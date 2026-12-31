import assert from 'node:assert/strict';
import test from 'node:test';
import { TABLET_GRAPHICS, TabletRenderBudget, isTabletDevice, tabletPixelRatio } from '../src/game/performanceProfile';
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
    assert(tabletPixelRatio(w,h,2,.65) < ratio);
  }
});
test('adaptive renderer decreases resolution under load; recovers slowly', () => {
  const budget = new TabletRenderBudget();
  for (let i=0; i<45; i++) budget.sample(50);
  assert.equal(budget.scale,.9);
  for (let i=0; i<1000; i++) budget.sample(50);
  assert.equal(budget.scale,.65);
  for (let i=0; i<500; i++) budget.sample(1000/30);
  assert(budget.scale>.65 && budget.scale<1);
  const scale=budget.scale;
  budget.sample(62000);
  assert.equal(budget.scale,scale);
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
import { REGIONAL_ATLAS, REGIONAL_SPRITES, REGIONAL_ROADSIDE_SIGNS, createRegionalArtGeometry, regionalAspect, findRegionalSignPlacement, type RegionalArtId } from '../src/game/regionalArt';
import { ROAD_NETWORK, isWaterAt, getNearestRoadInfo } from '../src/game/worldLayout';
import { buildRoadSignageAndPortals } from '../src/game/roadSignage';
import type { ColliderBox } from '../src/game/proceduralCity';

test('regional art contains all seven identities and original transparent PNG bytes', () => {
  const atlas = readFileSync(new URL('../public/assets/regions/regional-graffiti.png', import.meta.url));
  assert.equal(atlas.readUInt32BE(16), REGIONAL_ATLAS.width);
  assert.equal(atlas.readUInt32BE(20), REGIONAL_ATLAS.height);
  assert.equal(atlas[25], 6); // PNG truecolor with alpha
  assert.equal(createHash('sha256').update(atlas).digest('hex'), 'dc9ddbcc98850e2cea13262133617f21d4c74e829f022411a86a684a8aa4ad9e');
  assert.equal(Object.keys(REGIONAL_SPRITES).length, 7);
  for (const id of Object.keys(REGIONAL_SPRITES) as RegionalArtId[]) {
    const geo = createRegionalArtGeometry(id);
    const uv = geo.getAttribute('uv');
    const pos = geo.getAttribute('position');
    assert.equal(uv.count, pos.count);
    assert.equal(pos.count, REGIONAL_SPRITES[id].slices.length * 4);
    geo.computeBoundingBox();
    const size = geo.boundingBox!.getSize(new THREE.Vector3());
    assert(Math.abs(size.x / size.y - regionalAspect(id)) < 0.04);
    for (let i = 0; i < uv.count; i++) {
      assert(uv.getX(i) >= 0 && uv.getX(i) <= 1);
      assert(uv.getY(i) >= 0 && uv.getY(i) <= 1);
      assert.equal(geo.getAttribute('normal').getZ(i), 1);
    }
    geo.dispose();
  }
});

test('six regional roadside panels fit on dry clear shoulders away from the road ribbon', () => {
  for (const spec of REGIONAL_ROADSIDE_SIGNS) {
    const road = ROAD_NETWORK.find(r => r.id === spec.roadId)!;
    assert(road);
    const width = 3.8 * regionalAspect(spec.id) + 0.38;
    const pose = findRegionalSignPlacement(road, spec.t, width, 0.22);
    assert(pose, spec.id + ' could not be positioned');
    const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
    for (const lx of [-width / 2, 0, width / 2]) {
      for (const lz of [-0.11, 0, 0.11]) {
        const x = pose.x + lx * c + lz * s, z = pose.z - lx * s + lz * c;
        assert(!isWaterAt(x, z));
        assert(getNearestRoadInfo(x, z).dist >= 2);
      }
    }
    // A large obstruction must cause rejection instead of placing the sign inside it.
    assert.equal(findRegionalSignPlacement(road, spec.t, width, 0.22, [
      {minX:-5000,maxX:5000,minZ:-5000,maxZ:5000},
    ]), null);
  }
});

test('existing portals and directional boards are retained; every new face shares one atlas and material', () => {
  const previousDoc = globalThis.document;
  const load = THREE.TextureLoader.prototype.load;
  const texture = new THREE.Texture({width: REGIONAL_ATLAS.width, height: REGIONAL_ATLAS.height} as HTMLImageElement);
  let finish: ((texture: THREE.Texture<HTMLImageElement>) => void) | undefined;
  let loadCount = 0;
  const ctx = { fillRect(){}, strokeRect(){}, fillText(){}, beginPath(){}, moveTo(){}, lineTo(){}, stroke(){} };
  const resources: { dispose: () => void }[] = [];
  const worldGroup = new THREE.Group();
  const colliders: ColliderBox[] = [];
  try {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: {
      createElement() { return { width: 0, height: 0, getContext() { return ctx; } }; },
    } });
    THREE.TextureLoader.prototype.load = function(url, onLoad) {
      assert(url.endsWith(REGIONAL_ATLAS.path));
      loadCount++;
      finish = onLoad;
      return texture;
    };
    buildRoadSignageAndPortals({worldGroup, colliders, track<T extends {dispose:()=>void}>(r: T): T { resources.push(r); return r; }});
    const cityPortals = worldGroup.getObjectByName('city_portals')!;
    assert.equal(cityPortals.children.length, 13);
    assert(worldGroup.getObjectByName('directional_signs')!.children.length > 0);
    assert.equal(worldGroup.getObjectByName('regional_identity_panels')!.children.length, 6);
    const artwork: THREE.Mesh[] = [];
    worldGroup.traverse(o => { if (o.name.startsWith('regional_art_')) artwork.push(o as THREE.Mesh); });
    assert.equal(artwork.length, 25); // 13 portals and six double-sided panels
    assert.equal(loadCount, 1);
    assert(artwork.every(o => !o.visible));
    assert.equal(new Set(artwork.map(o => o.material)).size, 1);
    const mat = artwork[0].material as THREE.MeshStandardMaterial;
    assert.equal(mat.map, texture);
    assert.equal(mat.emissiveMap, texture);
    assert(mat.alphaTest > 0);
    finish!(texture);
    assert(artwork.every(o => o.visible));
    assert.equal(new Set(artwork.map(o => o.name)).size, 7);
  } finally {
    THREE.TextureLoader.prototype.load = load;
    Object.defineProperty(globalThis, 'document', {configurable:true, value: previousDoc});
    resources.forEach(r => r.dispose());
  }
});
