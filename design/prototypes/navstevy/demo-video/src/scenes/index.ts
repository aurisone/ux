import type { Scene } from "../scene.ts"
import { coldOpen } from "./00-cold-open.ts"
import { prvniSpusteni } from "./01-prvni-spusteni.ts"
import { prvniNavsteva } from "./02-prvni-navsteva.ts"
import { zprava } from "./03-zprava.ts"
import { upravy } from "./04-upravy.ts"
import { vstupy } from "./05-vstupy.ts"
import { exportScene } from "./06-export.ts"
import { sablony } from "./07-sablony.ts"
import { close } from "./99-close.ts"

export const FILM_TITLE = process.env.DEMO_FILM_TITLE ?? "Auris One: první kroky"

export const scenes: Scene[] = [coldOpen, prvniSpusteni, prvniNavsteva, zprava, upravy, vstupy, exportScene, sablony, close]
