import { BoxGeometry, Group, Mesh, MeshLambertMaterial, type Object3D } from "three";
import { HAIR_SHAPES, type HairStyle, type HeroLook } from "./avatar";

// Personagem de caixas, visual próprio. Animação toda procedural:
// andar, parado (respira e pisca) e usando (braços à frente).

export type HeroState = "parado" | "andando" | "usando";

export type Hero = {
  group: Group;
  // Devolve true enquanto ainda precisa de quadros seguidos (andando, usando ou voltando ao repouso).
  update: (dt: number, state: HeroState) => boolean;
  setLook: (look: HeroLook) => void;
  dispose: () => void;
};

type Pose = { leg: number; armL: number; armR: number; spread: number; head: number; lean: number; bob: number; roll: number };
const REST: Pose = { leg: 0, armL: 0, armR: 0, spread: 0.05, head: 0, lean: 0, bob: 0, roll: 0 };

export function createHero(look: HeroLook, options: { reducedMotion?: boolean } = {}): Hero {
  const still = options.reducedMotion ?? false;
  const unitBox = new BoxGeometry(1, 1, 1);
  const mat = {
    pele: new MeshLambertMaterial(),
    cabelo: new MeshLambertMaterial(),
    camiseta: new MeshLambertMaterial(),
    calca: new MeshLambertMaterial(),
    sapato: new MeshLambertMaterial({ color: 0x2b2b2b }),
    olho: new MeshLambertMaterial({ color: 0x1a1a1a }),
  };
  const box = (parent: Object3D, w: number, h: number, d: number, x: number, y: number, z: number, material: MeshLambertMaterial) => {
    const mesh = new Mesh(unitBox, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const group = new Group();
  const body = new Group(); // balanço do passo
  const upper = new Group(); // tronco, braços e cabeça (respiração)
  const legL = new Group(); const legR = new Group(); const armL = new Group(); const armR = new Group();
  const head = new Group(); const eyes = new Group(); const hair = new Group();
  for (const leg of [legL, legR]) {
    box(leg, 0.2, 0.42, 0.22, 0, -0.2, 0, mat.calca);
    box(leg, 0.22, 0.1, 0.28, 0, -0.45, 0.03, mat.sapato);
  }
  legL.position.set(-0.12, 0.5, 0); legR.position.set(0.12, 0.5, 0);
  box(body, 0.5, 0.12, 0.3, 0, 0.55, 0, mat.calca); // quadril
  box(upper, 0.5, 0.46, 0.3, 0, 0.82, 0, mat.camiseta); // tronco
  for (const arm of [armL, armR]) {
    box(arm, 0.16, 0.22, 0.18, 0, -0.11, 0, mat.camiseta); // manga
    box(arm, 0.13, 0.3, 0.15, 0, -0.36, 0, mat.pele); // antebraço e mão
  }
  armL.position.set(-0.335, 1.02, 0); armR.position.set(0.335, 1.02, 0);
  box(head, 0.42, 0.42, 0.4, 0, 0.22, 0, mat.pele);
  box(eyes, 0.06, 0.07, 0.02, -0.09, 0, 0, mat.olho);
  box(eyes, 0.06, 0.07, 0.02, 0.09, 0, 0, mat.olho);
  eyes.position.set(0, 0.24, 0.205);
  box(head, 0.09, 0.025, 0.02, -0.09, 0.31, 0.205, mat.cabelo); // sobrancelhas
  box(head, 0.09, 0.025, 0.02, 0.09, 0.31, 0.205, mat.cabelo);
  head.position.set(0, 1.06, 0);
  head.add(eyes, hair);
  upper.add(armL, armR, head);
  body.add(legL, legR, upper);
  group.add(body);

  let style: HairStyle | null = null;
  function setLook(next: HeroLook) {
    mat.pele.color.setHex(next.pele);
    mat.cabelo.color.setHex(next.cabelo);
    mat.camiseta.color.setHex(next.camiseta);
    mat.calca.color.setHex(next.calca);
    if (next.estiloCabelo === style) return;
    style = next.estiloCabelo;
    hair.clear();
    for (const [w, h, d, x, y, z, part] of HAIR_SHAPES[style]) box(hair, w, h, d, x, y, z, part ? mat.camiseta : mat.cabelo);
  }
  setLook(look);

  const pose: Pose = { ...REST };
  const target: Pose = { ...REST };
  let clock = 0;
  let walkPhase = 0;
  let blinkIn = 2 + Math.random() * 3;
  let blinkLeft = 0;

  function update(dt: number, state: HeroState) {
    clock += dt;
    Object.assign(target, REST);
    let breath = 0;
    if (state === "andando") {
      walkPhase += dt * 11;
      const s = Math.sin(walkPhase);
      target.leg = s * 0.7;
      target.armL = -s * 0.55; target.armR = s * 0.55;
      target.bob = Math.abs(Math.cos(walkPhase)) * 0.05;
      target.roll = s * 0.04;
      target.lean = 0.06;
    } else if (state === "usando") {
      const fidget = still ? 0 : Math.sin(clock * 16) * 0.07;
      target.armL = -1.25 + fidget; target.armR = -1.25 - fidget;
      target.spread = 0.12;
      target.head = 0.15;
      target.lean = 0.04;
    } else {
      walkPhase = 0;
      if (!still) {
        breath = Math.sin(clock * 2.4);
        target.spread = 0.05 + breath * 0.015;
      }
    }

    // Aproxima a pose do alvo; sem animação, vai direto.
    const blend = still ? 1 : 1 - Math.exp(-(state === "andando" ? 22 : 10) * dt);
    let gap = 0;
    for (const key of Object.keys(pose) as (keyof Pose)[]) {
      pose[key] += (target[key] - pose[key]) * blend;
      gap = Math.max(gap, Math.abs(target[key] - pose[key]));
    }

    // Piscar de vez em quando.
    if (!still) {
      blinkIn -= dt;
      if (blinkIn <= 0) { blinkLeft = 0.14; blinkIn = 2.5 + Math.random() * 3.5; }
      blinkLeft = Math.max(0, blinkLeft - dt);
    }
    eyes.scale.y = blinkLeft > 0 ? 0.2 : 1;

    legL.rotation.x = pose.leg; legR.rotation.x = -pose.leg;
    armL.rotation.x = pose.armL; armR.rotation.x = pose.armR;
    armL.rotation.z = -pose.spread; armR.rotation.z = pose.spread;
    head.rotation.x = pose.head;
    body.rotation.x = pose.lean; body.rotation.z = pose.roll;
    body.position.y = pose.bob;
    upper.position.y = breath * 0.008;
    return state !== "parado" || gap > 0.004;
  }
  update(0, "parado");

  return {
    group,
    update,
    setLook,
    dispose() {
      unitBox.dispose();
      for (const item of Object.values(mat)) item.dispose();
    },
  };
}
