// SRD 5.2.1 action overlay: tags each SRD feature with its action economy (action, bonus
// action, reaction, movement…). Public data — only SRD-derived content lives here.
import basics from "./basicas.json";
import species from "./especies.json";
import feats from "./dotes.json";
import barbaro from "./barbaro.json";
import bardo from "./bardo.json";
import brujo from "./brujo.json";
import clerigo from "./clerigo.json";
import druida from "./druida.json";
import explorador from "./explorador.json";
import guerrero from "./guerrero.json";
import hechicero from "./hechicero.json";
import mago from "./mago.json";
import monje from "./monje.json";
import paladin from "./paladin.json";
import picaro from "./picaro.json";

const classList = [barbaro, bardo, brujo, clerigo, druida, explorador, guerrero, hechicero, mago, monje, paladin, picaro];

export const SRD_ACTIONS = {
  basics,
  species,
  feats,
  classes: Object.fromEntries(classList.map((c) => [c.clase, c])),
};
