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
import { AramarEngine } from '../src/game/engine';
import { VEHICLES, createDefaultConfig, computeEffectiveStats } from '../src/game/vehiclesData';
import * as THREE from 'three';

test('rear-view button is present in the smartphone and tablet driving deck', () => {
  for (const isTablet of [false,true]) {
    const markup=renderToStaticMarkup(createElement(TouchControls,{
      isPortrait:false,isTablet,speedKmh:80,gear:3,rpmNorm:.5,nitro:100,isBoosting:false,isDrifting:false,
      touchActive:{throttle:false,brake:false,nitro:false,drift:false},
      onTouchAction(){},onSteerAxisChange(){},rearViewActive:false,onRearViewChange(){},
    }));
    assert(markup.includes('Segure para olhar para trás'));
    assert(markup.includes('TRÁS'));
    assert(markup.includes('Freio e Ré'));
  }
});

test('held rear camera reverses the view, release restores chase mode without a fly-through', () => {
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
