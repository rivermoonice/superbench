/**
 * Shared procedural materials — no external textures.
 * Tuned for a bright moonlit night (readable forms, still atmospheric).
 */
import * as THREE from "three";

export function createMaterials() {
  const stone = new THREE.MeshStandardMaterial({
    color: 0x9aa0ac,
    roughness: 0.82,
    metalness: 0.04,
    flatShading: false,
  });

  const stoneDark = new THREE.MeshStandardMaterial({
    color: 0x6a7080,
    roughness: 0.88,
    metalness: 0.04,
  });

  const stoneWarm = new THREE.MeshStandardMaterial({
    color: 0xa89888,
    roughness: 0.85,
    metalness: 0.03,
  });

  const roof = new THREE.MeshStandardMaterial({
    color: 0x4a6480,
    roughness: 0.7,
    metalness: 0.08,
  });

  const roofDark = new THREE.MeshStandardMaterial({
    color: 0x3a5068,
    roughness: 0.75,
    metalness: 0.06,
  });

  const gold = new THREE.MeshStandardMaterial({
    color: 0xe0b83a,
    roughness: 0.32,
    metalness: 0.7,
    emissive: 0x5a4000,
    emissiveIntensity: 0.35,
  });

  const wood = new THREE.MeshStandardMaterial({
    color: 0x6a4830,
    roughness: 0.82,
    metalness: 0.02,
  });

  const woodDark = new THREE.MeshStandardMaterial({
    color: 0x4a3020,
    roughness: 0.88,
    metalness: 0.02,
  });

  const grass = new THREE.MeshStandardMaterial({
    color: 0x4a7a52,
    roughness: 0.9,
    metalness: 0.0,
  });

  const grassDark = new THREE.MeshStandardMaterial({
    color: 0x356040,
    roughness: 0.92,
    metalness: 0.0,
  });

  const water = new THREE.MeshStandardMaterial({
    color: 0x1a4a68,
    roughness: 0.18,
    metalness: 0.55,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 1.2,
  });

  const windowGlow = new THREE.MeshStandardMaterial({
    color: 0xffd080,
    emissive: 0xffb050,
    emissiveIntensity: 2.2,
    roughness: 0.35,
    metalness: 0.08,
  });

  const bannerRed = new THREE.MeshStandardMaterial({
    color: 0xc03030,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const bannerGreen = new THREE.MeshStandardMaterial({
    color: 0x2a8a48,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const bannerBlue = new THREE.MeshStandardMaterial({
    color: 0x3a60b0,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const bannerYellow = new THREE.MeshStandardMaterial({
    color: 0xd4a020,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const cloak = new THREE.MeshStandardMaterial({
    color: 0x2a3a58,
    roughness: 0.75,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const skin = new THREE.MeshStandardMaterial({
    color: 0xe0b888,
    roughness: 0.7,
    metalness: 0.0,
  });

  const scarf = new THREE.MeshStandardMaterial({
    color: 0xc02828,
    roughness: 0.65,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const hoopGold = new THREE.MeshStandardMaterial({
    color: 0xffd860,
    roughness: 0.28,
    metalness: 0.75,
    emissive: 0x6a5000,
    emissiveIntensity: 0.55,
  });

  const eyeGlow = new THREE.MeshBasicMaterial({
    color: 0xa0ff55,
    transparent: true,
    opacity: 0.9,
  });

  const spark = new THREE.MeshBasicMaterial({
    color: 0xc8e8ff,
    transparent: true,
    opacity: 0.8,
  });

  const moonMist = new THREE.MeshBasicMaterial({
    color: 0xc0d0e8,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    stone,
    stoneDark,
    stoneWarm,
    roof,
    roofDark,
    gold,
    wood,
    woodDark,
    grass,
    grassDark,
    water,
    windowGlow,
    bannerRed,
    bannerGreen,
    bannerBlue,
    bannerYellow,
    cloak,
    skin,
    scarf,
    hoopGold,
    eyeGlow,
    spark,
    moonMist,
  };
}
