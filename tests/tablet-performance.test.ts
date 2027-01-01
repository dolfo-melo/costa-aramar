import assert from 'node:assert/strict';
import test from 'node:test';
import { TABLET_GRAPHICS, TabletFramePacer, TabletRenderBudget, isTabletDevice, tabletPixelRatio } from '../src/game/performanceProfile';
import { StandbyLifecycle } from '../src/game/standbyLifecycle';
import { headlightProjectionAlpha, PLAYER_HEADLIGHT } from '../src/game/headlightProjection';

test('tablet detection covers Android tablets and respects phone identifiers', () => {
  assert(isTabletDevice('Android 16; SM-X210 Mobile Safari', 960, 600, 5));
  assert(isTabletDevice('Android 15; Tablet Safari', 960, 600, 5));
  assert(!isTabletDevice('Android 16; Pixel Mobile', 390, 850, 5));
  assert(!isTabletDevice('iPhone', 844, 390, 5));
});
test('tablet resolution respects pixel budget independently of DOM resolution', () => {
  for (const [w,h] of [[1280,800],[1920,1200],[960,600],[600,960]]) {
    const ratio = tabletPixelRatio(w,h,2);
    assert(ratio <= TABLET_GRAPHICS.maxPixelRatio);
    assert(w*h*ratio*ratio <= TABLET_GRAPHICS.pixelBudget + 1);
    assert(tabletPixelRatio(w,h,2,TABLET_GRAPHICS.minRenderScale) < ratio);
  }
});
test('adaptive renderer decreases resolution under load; recovers slowly', () => {
  const budget = new TabletRenderBudget();
  for (let i=0; i<45; i++) budget.sample(50);
  assert.equal(budget.scale,.95);
  for (let i=0; i<1000; i++) budget.sample(50);
  assert.equal(budget.scale,TABLET_GRAPHICS.minRenderScale);
  for (let i=0; i<500; i++) budget.sample(1000/30);
  assert(budget.scale>TABLET_GRAPHICS.minRenderScale && budget.scale<1);
  const scale=budget.scale;
  budget.sample(62000);
  assert.equal(budget.scale,scale);
});
test('A9+ landscape keeps native CSS pixel density even at the adaptive quality floor', () => {
  for (const [w,h] of [[960,600],[980,600],[600,960]]) {
    const high = tabletPixelRatio(w,h,2);
    const low = tabletPixelRatio(w,h,2,0);
    assert(high >= 1.2);
    assert(low >= 1);
    assert.equal(low, tabletPixelRatio(w,h,2,TABLET_GRAPHICS.minRenderScale));
    assert(w*h*high*high <= TABLET_GRAPHICS.pixelBudget + 1);
  }
});

test('tablet pacing maintains 30 FPS at 60/90/120 Hz with timing jitter, no catch-up burst', () => {
  for (const refresh of [60,90,120]) {
    const pacer = new TabletFramePacer();
    let renders = 0;
    for(let i=0;i<refresh*10;i++) {
      const now = i*1000/refresh + Math.sin(i*2.1)*1.8;
      if(pacer.shouldRender(now, 30)) renders++;
    }
    assert(Math.abs(renders-300) <= 1, `${refresh} Hz: ${renders} frames`);
    assert(pacer.shouldRender(20_000,30));
    assert(!pacer.shouldRender(20_001,30));
    assert(pacer.shouldRender(20_002,8));
    assert(!pacer.shouldRender(20_010,8));
    pacer.reset();
    assert(pacer.shouldRender(20_012,30));
  }
});

test('visibility and native lifecycle release once and request one cold restart', () => {
  const calls:string[]=[];
  const lifecycle = new StandbyLifecycle(()=>calls.push('standby'),()=>calls.push('restart'));
  lifecycle.background();
  lifecycle.background(true);
  lifecycle.foreground(true); // native still stopped
  assert.deepEqual(calls,['standby']);
  lifecycle.foreground(false,true); // native resumed before visible
  assert(lifecycle.needsResume);
  lifecycle.foreground(true);
  lifecycle.foreground(true,true);
  assert.deepEqual(calls,['standby','restart']);
});
test('native resume recovers when background event was not delivered', () => {
  const calls:string[]=[];
  const lifecycle = new StandbyLifecycle(()=>calls.push('standby'),()=>calls.push('restart'));
  lifecycle.foreground(true,true);
  assert.deepEqual(calls,['standby','restart']);
});
test('headlamp footprint has no visible edge and a gradual ramp', () => {
  for (let i=0; i<=100;i++) {
    const a=i/100;
    assert.equal(headlightProjectionAlpha(-1,a),0);
    assert.equal(headlightProjectionAlpha(1,a),0);
    assert.equal(headlightProjectionAlpha(a*2-1,0),0);
    assert.equal(headlightProjectionAlpha(a*2-1,1),0);
  }
  assert(headlightProjectionAlpha(.2,.1) > headlightProjectionAlpha(.2,.01));
  assert(headlightProjectionAlpha(.2,.25) > headlightProjectionAlpha(.2,.9));
  assert(PLAYER_HEADLIGHT.targetDistance < PLAYER_HEADLIGHT.reach);
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TouchControls } from '../src/components/TouchControls';
import { AramarEngine, type RandomCollectible } from '../src/game/engine';
import { VEHICLES, createDefaultConfig, computeEffectiveStats } from '../src/game/vehiclesData';
import * as THREE from 'three';

test('rear-view button is present in the smartphone and tablet driving deck', () => {
  for (const isTablet of [false,true]) {
    const markup=renderToStaticMarkup(createElement(TouchControls,{
      isPortrait:false,isTablet,speedKmh:80,gear:3,rpmNorm:.5,nitro:100,isBoosting:false,isDrifting:false,
      touchActive:{throttle:false,brake:false,nitro:false,drift:false},
      onTouchAction(){},onSteerAxisChange(){},rearViewActive:false,onRearViewChange(){},
    }));
    assert(markup.includes('Ativar visão traseira'));
    assert(markup.includes('TRÁS'));
    assert(markup.includes('Freio e Ré'));
  }
});

test('toggled rear camera reverses the view, second toggle restores chase mode without a fly-through', () => {
  const e:any=Object.create(AramarEngine.prototype);
  Object.assign(e,{camera:new THREE.PerspectiveCamera(60,2,.1,1000),mode:'freeroam',cameraMode:'chase',
    paused:false,keys:new Set(),px:20,pz:30,pHeading:Math.PI/2,pSpeed:30,camGroundY:0,
    pGroundY:0,camHeading:Math.PI/2,camShake:0,simTime:0,isBoosting:false,isDrifting:false,
    takedownTimer:0,crashTimer:0});
  const root = new THREE.Group();
  root.position.set(e.px,0,e.pz); root.rotation.y=e.pHeading;
  e.playerRig={root};
  const stats=computeEffectiveStats(VEHICLES[0],createDefaultConfig(VEHICLES[0]));
  e.setRearView(true);
  e.updateCamera(.033,stats);
  assert(e.camera.position.x>e.px);
  assert(e.camera.getWorldDirection(new THREE.Vector3()).x<-.95);
  e.setRearView(false);
  e.updateCamera(.033,stats);
  assert(e.camera.position.x<e.px);
  assert.equal(e.cameraMode,'chase');
});

test('headlight is centered on real lamp anchors and aimed down and forward', () => {
  const e:any=Object.create(AramarEngine.prototype);
  const bodyTilt=new THREE.Group();
  bodyTilt.rotation.x=.04;
  const frontLampAnchors=[new THREE.Vector3(-.64,.55,2.4),new THREE.Vector3(.64,.55,2.4)];
  Object.assign(e,{playerRig:{bodyTilt,frontLampAnchors},playerHeadlightSpot:new THREE.SpotLight(),
    playerHeadlightTarget:new THREE.Object3D()});
  e.updatePlayerHeadlightPosition();
  const p=e.playerHeadlightSpot.position;
  const t=e.playerHeadlightTarget.position;
  assert(Math.abs(p.x)<.01);
  assert(t.y<p.y && t.z>p.z);
  assert(Math.abs(t.z-p.z-PLAYER_HEADLIGHT.targetDistance)<.001);
});

import { RearViewButton } from '../src/components/RearViewButton';
import { fitMapViewport } from '../src/components/MapModal';
import { IntroCutsceneOverlay } from '../src/components/IntroCutsceneOverlay';
import { INTRO_CUTSCENE_CHAPTERS } from '../src/game/cutsceneData';
import { isVehicleUnlocked } from '../src/game/vehiclesData';

const ALL_CLASSICS = VEHICLES.filter(v => v.category === 'Clássico');
function buildCollectibleEngine() {
  const engine: any = Object.create(AramarEngine.prototype);
  let spot = 0;
  Object.assign(engine, {
    world: { worldGroup: new THREE.Group() }, collectibles: [], collectibleSeq: 0,
    lockedVehiclePool: [], pickRandomCollectibleSpot: () => ({x: ++spot * 160, z: 0}),
  });
  engine.spawnRandomCollectibles(16);
  return engine;
}
function lockedPool(owned: string[] = [], unlocked: string[] = []) {
  return ALL_CLASSICS.filter(v => !isVehicleUnlocked(v, owned, unlocked)).map(v => ({
    id:v.id, name:v.name, brandName:v.brandName, category:v.category,
  }));
}
test('all 8 classics (including Cheva) appear simultaneously within 16 collectibles across random initial rolls', () => {
  assert.equal(ALL_CLASSICS.length, 8);
  for (let i=0; i<20; i++) {
    const engine=buildCollectibleEngine();
    engine.setLockedVehiclePool(lockedPool());
    const all: RandomCollectible[]=engine.getCollectiblesSnapshot();
    const vehicles=all.filter(c=>c.kind==='vehicle');
    assert.equal(all.length,16);
    assert.equal(engine.world.worldGroup.children.length,16);
    assert.equal(vehicles.length,8);
    assert.deepEqual(new Set(vehicles.map(c=>c.vehicleId)), new Set(ALL_CLASSICS.map(v=>v.id)));
    assert(vehicles.some(c=>c.vehicleId==='guara-cheva'));
    assert.deepEqual(engine.getCollectiblesSnapshot(),all);
    engine.setLockedVehiclePool(lockedPool());
    assert.deepEqual(engine.getCollectiblesSnapshot(),all);
  }
});
test('existing six vehicle tokens are preserved when two are restored; owned/unlocked tokens do not respawn', () => {
  const engine=buildCollectibleEngine();
  const six=lockedPool().filter(v=>!['guara-cheva','volker-alvorada'].includes(v.id));
  engine.setLockedVehiclePool(six);
  const first=(engine.getCollectiblesSnapshot() as RandomCollectible[]).filter(c=>c.kind==='vehicle');
  assert.equal(first.length,6);
  engine.setLockedVehiclePool(lockedPool());
  const full: RandomCollectible[]=engine.getCollectiblesSnapshot();
  assert.equal(full.filter(c=>c.kind==='vehicle').length,8);
  for (const original of first) assert(full.includes(original));
  engine.setLockedVehiclePool(lockedPool(['guara-cheva'],['volker-alvorada']));
  const next: RandomCollectible[]=engine.getCollectiblesSnapshot();
  assert.equal(next.length,16);
  assert.equal(next.filter(c=>c.kind==='vehicle').length,6);
  assert(!next.some(c=>['guara-cheva','volker-alvorada'].includes(c.vehicleId ?? '')));
});
test('rear touch button persists after pointer release; non-primary touch and keyboard toggle without a duplicate click', () => {
  let active=false;
  const make=()=>RearViewButton({active,onChange(v){active=v},cockpit:true});
  let button=make();
  const pointer={pointerType:'touch',isPrimary:false,button:0,preventDefault(){},stopPropagation(){}};
  button.props.onPointerDown(pointer);
  assert.equal(active,true);
  assert.equal(button.props.onPointerUp,undefined); // release cannot cancel a toggle
  button=make();
  button.props.onClick({detail:1});
  assert.equal(active,true); // synthetic click after touch must not undo it
  button.props.onPointerDown(pointer);
  assert.equal(active,false);
  make().props.onClick({detail:0});
  assert.equal(active,true); // keyboard and assistive tech
});
test('engine rejects rear-view activation outside gameplay and accepts persistent toggle during races', () => {
  const e:any=Object.create(AramarEngine.prototype);
  Object.assign(e,{mode:'title',paused:false,keys:new Set()});
  assert.equal(e.setRearView(true),false);
  e.mode='race';
  assert.equal(e.setRearView(true),true);
  assert.equal(e.rearViewEnabled,true);
  e.paused=true;
  assert.equal(e.setRearView(true),false);
  e.paused=false;
  assert.equal(e.setRearView(false),false);
});
test('entire map fits both axes of phone and tablet viewport without distorting the aspect', () => {
  for (const [w,h] of [[924,300],[800,250],[640,200],[960,460],[1280,660],[390,690]]) {
    for (const ratio of [330/226,16/9]) {
      const size=fitMapViewport(w,h,ratio)!;
      assert(size.width<=w && size.height<=h);
      assert(Math.abs(size.width - size.height*ratio)<ratio+1);
    }
  }
  assert.equal(fitMapViewport(0,300,330/226),null);
});
test('all intro chapters retain skip, next, and independently bounded cinematic bars', () => {
  for (let sceneIdx=0;sceneIdx<INTRO_CUTSCENE_CHAPTERS.length;sceneIdx++) {
    const markup=renderToStaticMarkup(createElement(IntroCutsceneOverlay,{sceneIdx,sceneProgress:.6,onJumpScene(){},onSkip(){}}));
    assert(markup.includes('intro-cinematic-top'));
    assert(markup.includes('intro-cinematic-view'));
    assert(markup.includes('intro-cinematic-bottom'));
    assert(markup.includes('Pular Intro'));
  }
});

import { LOADING_DURATION_MS, loadingProgress, remainingLoadingMs } from '../src/game/loadingTiming';
import { NewGameConfirmation } from '../src/components/NewGameConfirmation';

test('loading screens share a four-second duration and never round up to 100% prematurely', () => {
  assert.equal(LOADING_DURATION_MS, 4000);
  for (const initial of [0, 6, 12]) {
    assert.equal(loadingProgress(0, initial), initial);
    for (let t = 1; t < 4000; t += 17) {
      assert(loadingProgress(t, initial) >= loadingProgress(t - 1, initial));
      assert(loadingProgress(t, initial) < 100);
    }
    assert.equal(loadingProgress(3999, initial), 99);
    assert.equal(loadingProgress(4000, initial), 100);
    assert.equal(loadingProgress(6000, initial), 100);
  }
  assert.equal(remainingLoadingMs(0), 4000);
  assert.equal(remainingLoadingMs(1500), 2500);
  assert.equal(remainingLoadingMs(4000), 0);
  assert.equal(remainingLoadingMs(7000), 0);
});

test('new game confirmation renders save data and independent cancel/confirm buttons', () => {
  const html = renderToStaticMarkup(createElement(NewGameConfirmation, {
    credits: 8200, vehicleCount: 2, winCount: 1, onCancel() {}, onConfirm() {},
  }));
  assert(html.includes('role="alertdialog"'));
  assert(html.includes('aria-modal="true"'));
  assert(html.includes('Iniciar novo jogo?'));
  assert(html.includes('R$ 8.200'));
  assert(html.includes('Veículos'));
  assert(html.includes('Vitórias'));
  assert(html.includes('Cancelar'));
  assert(html.includes('Reiniciar save'));
  assert(!html.includes('title-overlay'));
});


import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { REGIONAL_ATLAS, REGIONAL_SPRITES, getRegionalDrawSlices, getDrivingRegionAt, regionalSettleTime, CIRCULAR_SETTLE_MS, REGIONAL_SPLASH_MS, REGIONAL_SETTLE_MS, type RegionalArtId } from '../src/game/regionalArt';
import { CITIES, ROAD_NETWORK, getOccupiedRoadId, getUrbanDistrictAt } from '../src/game/worldLayout';

test('all seven regional splashes use the exact transparent original image and bounded pixel slices', () => {
  const atlas = readFileSync(new URL('../public/assets/regions/regional-graffiti.png', import.meta.url));
  assert.equal(atlas.readUInt32BE(16), REGIONAL_ATLAS.width);
  assert.equal(atlas.readUInt32BE(20), REGIONAL_ATLAS.height);
  assert.equal(atlas[25], 6);
  assert.equal(createHash('sha256').update(atlas).digest('hex'), 'dc9ddbcc98850e2cea13262133617f21d4c74e829f022411a86a684a8aa4ad9e');
  assert.equal(Object.keys(REGIONAL_SPRITES).length, 7);
  for (const id of Object.keys(REGIONAL_SPRITES) as RegionalArtId[]) {
    const [left, top, right, bottom] = REGIONAL_SPRITES[id].bounds;
    const slices = getRegionalDrawSlices(id);
    assert(slices.length > 0);
    for (const { sx, sy, w, h, dx, dy } of slices) {
      assert(w > 0 && h > 0);
      assert(sx >= left && sx + w <= right);
      assert(sy >= top && sy + h <= bottom);
      assert(dx >= 0 && dx + w <= right - left);
      assert(dy >= 0 && dy + h <= bottom - top);
    }
  }
});

test('annotated regional territories classify municipal land, Serra, north farms and southwest beach', () => {
  for (const city of CITIES) assert.equal(getDrivingRegionAt(city.center.x, city.center.z).id, city.id);
  const reference = (x: number,y: number) => ({ x: -1650+x*3300/1260, z: -1130+(y-13)*2260/864 });
  const samples: [number,number,RegionalArtId][] = [
    [850,790,'aramar'], [550,690,'aramar'],
    [310,553,'sao-jeronimo'], [690,380,'imaculada'], [1155,255,'barra-mangues'],
    [40,320,'serra'], [200,220,'serra'],
    [100,70,'rural'], [480,40,'rural'], [760,75,'rural'], [1110,55,'rural'],
    [280,835,'rural'], [120,840,'rural'], [430,850,'rural'], [60,660,'rural'],
  ];
  for (const [x,y,id] of samples) {
    const p = reference(x,y);
    assert.equal(getDrivingRegionAt(p.x,p.z).id,id,JSON.stringify({x,y}));
  }
  assert.equal(getDrivingRegionAt(800,380).id,'aramar');
  assert.deepEqual(getDrivingRegionAt(-1550,-350), {id:'serra', label:'Serra do Jerônimo'});
  assert.deepEqual(getDrivingRegionAt(0,-1050), {id:'rural', label:'Zona Rural · Sertão Norte'});
  assert.deepEqual(getDrivingRegionAt(-1200,1050), {id:'rural', label:'Zona Rural · Costa Sudoeste'});
  assert.equal(getDrivingRegionAt(-500,730).id,'aramar'); // airport
  assert.equal(getDrivingRegionAt(-600,575).id,'aramar'); // racetrack
  const loop = ROAD_NETWORK.find(road => road.id === 'rodovia-circular')!;
  assert.equal(loop.name,'Rodovia Circular SE-200');
  const clearPoints = loop.smoothPoints.filter(p => getOccupiedRoadId(p.x,p.z) === loop.id);
  assert(clearPoints.length > 150);
  const urban = clearPoints.filter(p => getUrbanDistrictAt(p.x,p.z)?.cityId === 'aramar');
  assert(urban.length > 10);
  for (const p of clearPoints) assert.deepEqual(getDrivingRegionAt(p.x,p.z),
    { id:'se-200', label:'Rodovia Circular SE-200' }, JSON.stringify(p));
  assert.equal(getDrivingRegionAt(130,915).id,'aramar');
  assert.equal(getDrivingRegionAt(645,545).id,'aramar');
});

test('municipal bridges and short access roads switch once between their adjoining territories', () => {
  const routes = [
    ['ponte-aramar-jeronimo','aramar','sao-jeronimo'],
    ['ponte-aramar-imaculada','aramar','imaculada'],
    ['ponte-aramar-barra','aramar','barra-mangues'],
    ['estrada-sj-imaculada','sao-jeronimo','imaculada'],
    ['acesso-sj-se065','serra','sao-jeronimo'],
    ['acesso-sj-sul-se065','serra','sao-jeronimo'],
  ] as const;
  for (const [id,from,to] of routes) {
    const r=ROAD_NETWORK.find(road=>road.id===id)!;
    const sampled = r.smoothPoints.filter(p=>getOccupiedRoadId(p.x,p.z)!=='rodovia-circular');
    const regions = sampled.map(p=>getDrivingRegionAt(p.x,p.z).id);
    assert.deepEqual(regions.filter((v,i)=>v!==regions[i-1]),[from,to],id);
    for (const p of sampled) {
      // Bridge shoulders are part of the same municipalities, not a third zone.
      for (const offset of [-8,8]) {
        const region=getDrivingRegionAt(p.x+offset,p.z).id;
        if (getOccupiedRoadId(p.x+offset,p.z)!=='rodovia-circular') {
          assert([from,to].includes(region as typeof from|typeof to),id);
        }
      }
    }
  }
  for (const id of ['estrada-orla-sudoeste','ponte-praia-sudoeste']) {
    const road=ROAD_NETWORK.find(r=>r.id===id)!;
    for (const p of road.smoothPoints) {
      if (getOccupiedRoadId(p.x,p.z)!=='rodovia-circular') assert.equal(getDrivingRegionAt(p.x,p.z).id,'rural',id);
    }
  }
});

test('circular banner is never selected for connecting roads or countryside outside the actual road ribbon', () => {
  for (const road of ROAD_NETWORK.filter(r => r.id !== 'rodovia-circular')) {
    for (const p of road.smoothPoints) {
      if (getOccupiedRoadId(p.x,p.z) !== 'rodovia-circular') {
        assert.notEqual(getDrivingRegionAt(p.x,p.z).id,'se-200',road.id);
      }
    }
  }
  for (const [x,z] of [[-295,152],[120,-30],[705,50],[-475,-315],[-1100,400],[0,0],[-250,-100],[360,-950]]) {
    assert.notEqual(getDrivingRegionAt(x,z).id,'se-200');
    assert(!getDrivingRegionAt(x,z).label.includes('Circular'));
  }
  // Scan countryside and city boundaries, including shoulders: no geographic fallback to Circular.
  for(let x=-1600;x<=1400;x+=25) for(let z=-1100;z<=1000;z+=25) {
    if(getDrivingRegionAt(x,z).id==='se-200') assert.equal(getOccupiedRoadId(x,z),'rodovia-circular');
  }
  assert.equal(regionalSettleTime('se-200'),CIRCULAR_SETTLE_MS);
  assert(CIRCULAR_SETTLE_MS > REGIONAL_SETTLE_MS);
  assert.equal(regionalSettleTime('aramar'),REGIONAL_SETTLE_MS);
});

test('regional splash displays for two seconds with short boundary stabilization and no physical signage', () => {
  assert.equal(REGIONAL_SPLASH_MS, 2000);
  assert.equal(REGIONAL_SETTLE_MS, 300);
  const signage = readFileSync(new URL('../src/game/roadSignage.ts', import.meta.url), 'utf8');
  assert(!signage.includes('regionalArt'));
  const component = readFileSync(new URL('../src/components/RegionalSplash.tsx', import.meta.url), 'utf8');
  assert.match(component, /candidate === lastRegion.current/);
  assert.match(component, /setTimeout\(\(\) => setShown\(null\), REGIONAL_SPLASH_MS\)/);
});

test('landscape HUD stretches full width and anchors controls to opposing flanks with centered telemetry', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.match(css, /\.driving-hud \{[^}]*width: 100%/);
  assert.match(css, /\.driving-hud \{[^}]*grid-template-columns: minmax\(0,1fr\)[^}]*justify-content: stretch/);
  assert.match(css, /\.touch-deck-landscape-phone \{[^}]*grid-template-columns: minmax\(0,1fr\) auto minmax\(0,1fr\)/);
  assert.match(css, /\.touch-deck-landscape-phone \.touch-left \{ justify-self: start/);
  assert.match(css, /\.touch-deck-landscape-phone \.touch-right \{ justify-self: end/);
  assert.match(css, /\.regional-splash \{[^}]*left: 50%[^}]*pointer-events: none/);
});

import { PORTAL_ATLAS, PORTAL_PLATES, createPortalPlateGeometry, portalPlateAspect } from '../src/game/portalArt';
import { PORTAL_PLACEMENTS, PORTAL_CLEARANCE, resolvePortalPose } from '../src/game/roadSignage';
import { getNearestRoadInfo, isWaterAt } from '../src/game/worldLayout';
import { buildCostaDeAramarWorld } from '../src/game/worldBuilder';
import type { ProceduralTextureSet } from '../src/game/textures';
import { makeCircleCollider } from '../src/game/proceduralCity';

test('all eight portal artwork faces retain their source aspect ratio and independent UV crops', () => {
  const data = readFileSync(new URL('../public/' + PORTAL_ATLAS.path, import.meta.url));
  assert.equal(data.readUInt32BE(16), PORTAL_ATLAS.width);
  assert.equal(data.readUInt32BE(20), PORTAL_ATLAS.height);
  assert.equal(data[25], 6); // PNG RGBA
  const slices = new Set<string>();
  for (const city of CITIES) {
    for (const side of ['entry', 'exit'] as const) {
      const rect = PORTAL_PLATES[city.id][side];
      const [l,t,r,b] = rect;
      assert(l >= 0 && t >= 0 && r <= PORTAL_ATLAS.width && b <= PORTAL_ATLAS.height);
      assert(r > l && b > t);
      const geo = createPortalPlateGeometry(city.id, side);
      assert(Math.abs(geo.parameters.width / geo.parameters.height - portalPlateAspect(city.id, side)) < 1e-6);
      const uv = geo.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) {
        assert(uv.getX(i) > l / PORTAL_ATLAS.width && uv.getX(i) < r / PORTAL_ATLAS.width);
        assert(uv.getY(i) > 1-b/PORTAL_ATLAS.height && uv.getY(i) < 1-t/PORTAL_ATLAS.height);
      }
      assert(!slices.has(rect.join(',')));
      slices.add(rect.join(','));
      geo.dispose();
    }
  }
  assert.equal(slices.size, 8);
});

test('all thirteen city portal positions keep supports off road and water and face incoming cars', () => {
  const colliders: ReturnType<typeof makeCircleCollider>[] = [];
  for (const cfg of PORTAL_PLACEMENTS) {
    const road = ROAD_NETWORK.find(r => r.id === cfg.roadId)!;
    const pose = resolvePortalPose(cfg, road, colliders);
    assert(pose, cfg.roadId);
    const inward = cfg.enteringForward ? 1 : -1;
    assert((Math.sin(pose.yaw)*pose.dir.x + Math.cos(pose.yaw)*pose.dir.z)*inward < -.99);
    for (const post of pose.posts) {
      assert(getNearestRoadInfo(post.x,post.z).dist >= 1.35);
      assert(!isWaterAt(post.x,post.z));
      colliders.push(makeCircleCollider(post.x,post.z,1.1));
    }
  }
  assert.equal(colliders.length, 26);
});

test('complete tablet world builds 13 portals, 26 correctly facing art meshes and four construction batches each', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const ctx = new Proxy({
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: () => ({width:128}),
    getImageData: () => ({data:new Uint8ClampedArray(4)}),
  }, { get: (obj, key) => Reflect.has(obj,key) ? Reflect.get(obj,key) : noop });
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({width:128,height:128,getContext:()=>ctx})}});
  const actualLoad = THREE.TextureLoader.prototype.load;
  let finish!: () => void;
  THREE.TextureLoader.prototype.load = function(_url,onLoad) {
    const tex = new THREE.Texture({width:PORTAL_ATLAS.width, height:PORTAL_ATLAS.height} as HTMLImageElement);
    finish = () => onLoad?.(tex);
    return tex;
  };
  const tex = new THREE.Texture();
  let world: ReturnType<typeof buildCostaDeAramarWorld> | undefined;
  try {
    world = buildCostaDeAramarWorld(new Proxy({}, {get:()=>tex}) as ProceduralTextureSet, true,true,true);
    const port = world.worldGroup.getObjectByName('barra_port_terminal')!;
    const reserve = world.worldGroup.getObjectByName('barra_mangrove_reserve')!;
    const lots = world.worldGroup.userData.aramarInfillLots as Array<{x:number;z:number;w:number;d:number;inside:boolean}>;
    assert(port.children.length > 0 && port.children.every(c=>c instanceof THREE.InstancedMesh));
    assert(reserve.userData.treeCount >= 60 && reserve.userData.treeCount <= 92);
    assert(reserve.children.length <= 3);
    assert(lots.length >= 20 && lots.length <= 46, `Aramar infill: ${lots.length}`);
    assert(lots.some(l=>!l.inside));
    console.log('Aramar infill:', lots.length, 'mangrove:', reserve.userData.treeCount);
    const portals = world.worldGroup.getObjectByName('city_portals')!;
    assert.equal(portals.children.length, 13);
    finish();
    const materials = new Set<THREE.Material>();
    const geometries = new Set<THREE.BufferGeometry>();
    for (const portal of portals.children) {
      const faces = portal.children.filter(c => c instanceof THREE.Mesh && !(c instanceof THREE.InstancedMesh)) as THREE.Mesh[];
      assert.equal(faces.length,2);
      assert.equal(portal.children.filter(c=>c instanceof THREE.InstancedMesh).length,4);
      assert.equal(portal.children.filter(c=>c instanceof THREE.Light).length,0);
      for (const face of faces) {
        assert(face.visible);
        assert(Math.abs(face.position.z) >= .51);
        assert((face.material as THREE.MeshBasicMaterial).polygonOffset);
        const geo = face.geometry as THREE.PlaneGeometry;
        assert(face.position.y-geo.parameters.height*face.scale.y/2 >= PORTAL_CLEARANCE-1e-6);
        materials.add(face.material as THREE.Material); geometries.add(face.geometry);
      }
      assert.equal(faces[0].rotation.y,0);
      assert.equal(faces[1].rotation.y,Math.PI);
    }
    assert.equal(materials.size,1);
    assert.equal(geometries.size,8);
  } finally {
    world?.dispose(); tex.dispose(); THREE.TextureLoader.prototype.load=actualLoad;
    if (descriptor) Object.defineProperty(globalThis,'document',descriptor);
    else Reflect.deleteProperty(globalThis,'document');
  }
});

import { DrivingRegionStatus } from '../src/components/DrivingRegionStatus';
import { MINIMAP_VIEW, minimapVisibleCrop } from '../src/game/minimapViewport';

test('the regional wallet supports all seven artwork identities, complete Portuguese labels and BRL balances', () => {
  const regions = [
    ['aramar','Aramar'],
    ['sao-jeronimo','São Jerônimo'],
    ['imaculada','Imaculada das Pedras'],
    ['barra-mangues','Barra dos Mangues'],
    ['serra','Serra do Jerônimo'],
    ['se-200','Rodovia Circular SE-200'],
    ['rural','Zona Rural · Sertão Norte'],
  ] as const;
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  for (const [regionId, location] of regions) {
    const markup = renderToStaticMarkup(createElement(DrivingRegionStatus, {
      regionId, location, credits: 18000, surface: 'Asfalto',
    }));
    assert(markup.includes(`data-region="${regionId}"`));
    assert(markup.includes(location));
    assert(markup.includes('18.000'));
    assert(markup.includes('Asfalto'));
    assert(!markup.includes('truncate'));
    assert(css.includes(`[data-region="${regionId}"]`));
  }
  const split = renderToStaticMarkup(createElement(DrivingRegionStatus,{
    regionId:'rural', location:'Zona Rural · Sertão Norte', credits:9999999,
  }));
  assert(split.includes('driving-region-detail'));
  assert(split.includes('9.999.999'));
  assert(!split.includes('driving-region-surface'));
});

test('HUD fonts are bundled local WOFF2 files, with five OFL licenses for the six weights/styles', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  const names = [...css.matchAll(/url\("\/assets\/fonts\/hud\/([^"]+\.woff2)"\)/g)].map(m=>m[1]);
  assert.equal(names.length,6);
  let bytes = 0;
  for (const name of names) {
    const data = readFileSync(new URL('../public/assets/fonts/hud/'+name,import.meta.url));
    assert.equal(data.toString('ascii',0,4),'wOF2');
    bytes += data.length;
  }
  assert(bytes < 220*1024);
  for(const family of ['barlow-condensed','caveat','cormorant-garamond','fraunces','oswald']){
    assert(readFileSync(new URL('../public/assets/fonts/hud/'+family+'-OFL.txt',import.meta.url),'utf8').includes('SIL Open Font License'));
  }
});

test('minimap is on left permanently, status on right, map stays enlarged and independently bounded', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url),'utf8');
  const left = app.indexOf('className={`driving-top-left ');
  const right = app.indexOf('className="driving-top-right',left);
  const map = app.indexOf('<Minimap',left), region = app.indexOf('<DrivingRegionStatus',right);
  assert(left >= 0 && left < map && map < right && right < region);
  assert(!app.slice(left,map).includes('showPhoneMenu'));
  const css = readFileSync(new URL('../src/index.css', import.meta.url),'utf8');
  assert.match(css,/\.driving-minimap \{ flex: none;/);
  assert.match(css,/\.driving-left-details \{[^}]*overflow: auto/);
  assert.match(css,/\.minimap-button\.minimap-compact \{ width: clamp\(96px, 30dvh, 146px\)/);
  assert.match(css,/\.driving-top-racing \{ flex-direction: row;/);
  assert.match(css,/\.minimap-canvas \{ width: 100%; height: auto; aspect-ratio: 196\/152;/);
});

test('minimap backing resolution doubles without changing logical projection and clips draws to visible source pixels', () => {
  assert.deepEqual(MINIMAP_VIEW, {width:196,height:152,pixelRatio:2,scale:.24});
  const crop = minimapVisibleCrop(1000,800,-200,-160,.5)!;
  assert.deepEqual(crop,{sx:204,sy:168,sw:392,sh:304,dx:-98,dy:-76,dw:196,dh:152});
  const edge = minimapVisibleCrop(1000,800, -30,-15,.5)!;
  assert.equal(edge.sx,0); assert.equal(edge.sy,0);
  assert.equal(edge.dx,-30); assert.equal(edge.dy,-15);
  assert(edge.dx+edge.dw <= 98 && edge.dy+edge.dh <= 76);
  assert.equal(minimapVisibleCrop(1000,800,200,200,.5),null);
  const source = readFileSync(new URL('../src/components/Minimap.tsx',import.meta.url),'utf8');
  assert(source.includes('ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)'));
  assert(source.includes('minimapVisibleCrop(staticMap.width, staticMap.height'));
});

import { VehicleMotion, VEHICLE_STEP, MAX_FRAME_DELTA } from '../src/game/vehicleMotion';
import { isBarraTerminalAt, getSurfaceAt } from '../src/game/worldLayout';

test('interpolation follows shortest yaw, restores the authoritative transform and does not smear teleports', () => {
  const root=new THREE.Group();
  const motion=new VehicleMotion();
  root.position.set(0,0,0);
  root.rotation.y=Math.PI-.1;
  motion.before(root);
  root.position.set(2,1,4);
  root.rotation.y=-Math.PI+.1;
  motion.after(root);
  motion.apply(root,.5);
  assert.deepEqual(root.position.toArray(),[1,.5,2]);
  assert(Math.abs(root.rotation.y-Math.PI)<1e-6);
  motion.restore();
  assert.deepEqual(root.position.toArray(),[2,1,4]);
  assert.equal(root.rotation.y,-Math.PI+.1);
  root.position.x=25;
  motion.apply(root,.5);
  assert.equal(root.position.x,25);
  motion.before(root); root.position.x=200; motion.after(root);
  motion.apply(root,0); assert.equal(root.position.x,200);
  motion.reset();
  assert.equal(MAX_FRAME_DELTA, VEHICLE_STEP*6);
});

test('new port access is dry and physically traversable; apron uses asphalt', () => {
  const road=ROAD_NETWORK.find(r=>r.id==='terminal-barra')!;
  assert(road && road.surface==='asphalt');
  assert(road.smoothPoints.every(p=>!isWaterAt(p.x,p.z)));
  assert(isBarraTerminalAt(1281,-224));
  assert.equal(getSurfaceAt(1281,-215),'asphalt');
  assert(!isBarraTerminalAt(1350,-224));
});

import { renderSurfacePixels, surfaceNoise, type SurfaceKind } from '../src/game/surfaceTextures';
import { resolveTextureSize } from '../src/game/textureQuality';
test('world texture profile keeps 512 on capable tablets and offers one-quarter pixel budget at 256', () => {
  assert.equal(resolveTextureSize('auto',false,4),512);
  assert.equal(resolveTextureSize('auto',false,2),256);
  assert.equal(resolveTextureSize('auto',true,8),256);
  assert.equal(resolveTextureSize('512',true,2),512);
  assert.equal(resolveTextureSize('256',false,8),256);
  assert.equal(resolveTextureSize('512',false,8,256),256);
  assert.equal(256*256/(512*512),.25);
});
test('world material noise wraps exactly across U and V seams', () => {
  for (const u of [.13,.57,.82]) {
    assert(Math.abs(surfaceNoise(0,u,19,24,31)-surfaceNoise(1,u,19,24,31))<1e-9);
    assert(Math.abs(surfaceNoise(u,0,19,24,31)-surfaceNoise(u,1,19,24,31))<1e-9);
  }
});
test('baked surfaces are deterministic, opaque, detailed and preserve their palette at 256/512', () => {
  const kinds: SurfaceKind[]=['asphalt','dirt','grass','sand','cobble','terracotta','pavers','plaster','metal','bark','foliage','stone','concrete','bump'];
  for (const kind of kinds) {
    const a=renderSurfacePixels(kind,256), b=renderSurfacePixels(kind,512);
    assert.equal(a.length,256*256*4);
    assert.equal(b.length,512*512*4);
    let total=0, totalB=0, min=255, max=0;
    for(let i=0;i<a.length;i+=4) {
      assert.equal(a[i+3],255);
      min=Math.min(min,a[i]); max=Math.max(max,a[i]); total+=a[i];
    }
    for(let i=0;i<b.length;i+=4) { assert.equal(b[i+3],255); totalB+=b[i]; }
    assert(max-min >= 18,kind+' lacks surface variation');
    assert(Math.abs(total/(256*256)-totalB/(512*512))<4,kind+' palette changes');
  }
  assert.deepEqual(renderSurfacePixels('grass',256),renderSurfacePixels('grass',256));
});
