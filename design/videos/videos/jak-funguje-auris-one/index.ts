import type { Video } from "../../src/video.ts";
import { novaNavsteva } from "../jak-zacit-s-auris-one/03-nova-navsteva.ts";
import { rozhovor } from "../jak-zacit-s-auris-one/04-rozhovor.ts";
import { zprava } from "../jak-zacit-s-auris-one/05-zprava.ts";
import { exportScene } from "../jak-zacit-s-auris-one/06-export.ts";
import { coDal } from "../jak-zacit-s-auris-one/07-co-dal.ts";
import { hook, kdoCo, triKroky, vstupy, vyzva } from "./grafika.ts";

/**
 * "How Auris One works" (card style, green-field test of the script toolset): animated graphics between the app
 * scenes of the onboarding film, so the film changes picture every 10-20 s. Needs an onboarded demo account;
 * scenes 03-06 build on each other's data.
 */
export const video: Video = {
  title: "Jak funguje Auris One",
  scenes: [hook, triKroky, novaNavsteva, vstupy, rozhovor, kdoCo, zprava, exportScene, coDal, vyzva],
};
