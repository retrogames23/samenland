import { buildingPicture } from "./assets";
import { seasonalImage, setRoof } from "./season-art";
import { FIRE, FLAME_FRAMES, FLAME_H, FLAME_W, fireLevel, flamePhase, flameStrip, glowSprite, noise1, soft, swing, type FireKind } from "./fire";
import waterWheelUrl from "@/assets/sprites/water-wheel.webp";
import campfire from "@/assets/sprites/campfire.webp";
import flameUrl from "@/assets/sprites/flame.webp";
import hut from "@/assets/sprites/cohesive/grain-hut.webp";
import coop from "@/assets/sprites/coop.webp";
import fence from "@/assets/sprites/fence.webp";
import chapel from "@/assets/sprites/cohesive/chapel.webp";
import watermill from "@/assets/sprites/cohesive/watermill.webp";
import harbor from "@/assets/sprites/cohesive/harbor.webp";
import stall from "@/assets/sprites/stall.webp";
import townhall from "@/assets/sprites/cohesive/townhall.webp";
import seat1 from "@/assets/sprites/cohesive/seat1.webp";
import seat2 from "@/assets/sprites/cohesive/seat2.webp";
import seat3 from "@/assets/sprites/cohesive/seat3.webp";
import seat1Light from "@/assets/sprites/cohesive/night/seat1.webp";
import seat2Light from "@/assets/sprites/cohesive/night/seat2.webp";
import seat3Light from "@/assets/sprites/cohesive/night/seat3.webp";
import manufactory from "@/assets/sprites/cohesive/manufactory.webp";
import steamworks from "@/assets/sprites/cohesive/steamworks.webp";
import station from "@/assets/sprites/cohesive/station.webp";
// suburb homes reuse the Hanseatic gabled house art (the old villa sprite was 19th-century)
import farmhouse from "@/assets/sprites/cohesive/grain-farmhouse.webp";
import cottage from "@/assets/sprites/cohesive/grain-cottage.webp";
import barn from "@/assets/sprites/cohesive/grain-barn.webp";
import church from "@/assets/sprites/cohesive/church.webp";
import mill from "@/assets/sprites/cohesive/mill.webp";
import millSails from "@/assets/sprites/mill-sails.webp";
import inn from "@/assets/sprites/cohesive/inn.webp";
import bakery from "@/assets/sprites/cohesive/bakery.webp";
import townhouse from "@/assets/sprites/cohesive/townhouse.webp";
import townhouse2 from "@/assets/sprites/cohesive/townhouse2.webp";
import patrician from "@/assets/sprites/cohesive/grain-patrician.webp";
import fachwerk from "@/assets/sprites/cohesive/grain-fachwerk.webp";
import steinhaus from "@/assets/sprites/cohesive/grain-steinhaus.webp";
import handwerker from "@/assets/sprites/cohesive/grain-handwerker.webp";
import villa from "@/assets/sprites/cohesive/grain-villa.webp";
import tenement from "@/assets/sprites/cohesive/tenement.webp";
import workshop from "@/assets/sprites/cohesive/workshop.webp";
import smithy from "@/assets/sprites/cohesive/smithy.webp";
import warehouse from "@/assets/sprites/cohesive/warehouse.webp";
import factory from "@/assets/sprites/cohesive/cathedral.webp";
import sawmill from "@/assets/sprites/cohesive/sawmill.webp";
import well from "@/assets/sprites/cohesive/well.webp";
import market from "@/assets/sprites/market.webp";
import hay from "@/assets/sprites/hay.webp";
import fishery from "@/assets/sprites/cohesive/fishery.webp";
import granary from "@/assets/sprites/cohesive/granary.webp";
import infirmary from "@/assets/sprites/cohesive/infirmary.webp";
import firehouse from "@/assets/sprites/cohesive/firehouse.webp";
import firerack from "@/assets/sprites/fire-rack.webp";
import guardhouse from "@/assets/sprites/cohesive/guardhouse.webp";
import school from "@/assets/sprites/cohesive/school.webp";
import belfry from "@/assets/sprites/cohesive/belfry.webp";
import theater from "@/assets/sprites/cohesive/theater.webp";
import theaterLight from "@/assets/sprites/cohesive/night/theater.webp";
import opera from "@/assets/sprites/cohesive/opera.webp";
import operaLight from "@/assets/sprites/cohesive/night/opera.webp";
import university from "@/assets/sprites/cohesive/university.webp";
import universityLight from "@/assets/sprites/cohesive/night/university.webp";
import exchange from "@/assets/sprites/cohesive/exchange.webp";
import exchangeLight from "@/assets/sprites/cohesive/night/exchange.webp";
import harvesthall from "@/assets/sprites/cohesive/harvesthall.webp";
import guildtower from "@/assets/sprites/cohesive/guildtower.webp";
import lighthouse from "@/assets/sprites/cohesive/lighthouse.webp";
import harvesthallLight from "@/assets/sprites/cohesive/night/harvesthall.webp";
import guildtowerLight from "@/assets/sprites/cohesive/night/guildtower.webp";
import lighthouseLight from "@/assets/sprites/cohesive/night/lighthouse.webp";
import orangery from "@/assets/sprites/cohesive/orangery.webp";
import orangeryLight from "@/assets/sprites/cohesive/night/orangery.webp";
import markethall from "@/assets/sprites/cohesive/markethall.webp";
import gatehouse from "@/assets/sprites/cohesive/gatehouse.webp";
import guildhall from "@/assets/sprites/cohesive/guildhall.webp";
import library from "@/assets/sprites/cohesive/library.webp";
import dairy from "@/assets/sprites/cohesive/dairy.webp";
import type { Kind } from "./world";

import bakeryLight from "@/assets/sprites/cohesive/night/bakery.webp";
import barnLight from "@/assets/sprites/cohesive/night/grain-barn.webp";
import chapelLight from "@/assets/sprites/cohesive/night/chapel.webp";
import churchLight from "@/assets/sprites/cohesive/night/church.webp";
import cottageLight from "@/assets/sprites/cohesive/night/grain-cottage.webp";
import dairyLight from "@/assets/sprites/cohesive/night/dairy.webp";
import factoryLight from "@/assets/sprites/cohesive/night/cathedral.webp";
import farmhouseLight from "@/assets/sprites/cohesive/night/grain-farmhouse.webp";
import fisheryLight from "@/assets/sprites/cohesive/night/fishery.webp";
import lodge from "@/assets/sprites/cohesive/lodge.webp";
import herbhut from "@/assets/sprites/cohesive/herbhut.webp";
import backhausLight from "@/assets/sprites/cohesive/night/backhaus.webp";
import herbergeLight from "@/assets/sprites/cohesive/night/herberge.webp";
import beginenhofLight from "@/assets/sprites/cohesive/night/beginenhof.webp";
import badestubeLight from "@/assets/sprites/cohesive/night/badestube.webp";
import badestubeImg from "@/assets/sprites/cohesive/badestube.webp";
import backhausImg from "@/assets/sprites/cohesive/backhaus.webp";
import herbergeImg from "@/assets/sprites/cohesive/herberge.webp";
import beginenhofImg from "@/assets/sprites/cohesive/beginenhof.webp";
import bigstoreImg from "@/assets/sprites/cohesive/bigstore.webp";
import bigstoreLight from "@/assets/sprites/cohesive/night/bigstore.webp";
import millrowImg from "@/assets/sprites/cohesive/millrow.webp";
import millrowLight from "@/assets/sprites/cohesive/night/millrow.webp";
import stonemasonImg from "@/assets/sprites/cohesive/stonemason.webp";
import stonemasonLight from "@/assets/sprites/cohesive/night/stonemason.webp";
import hammerworksImg from "@/assets/sprites/cohesive/hammerworks.webp";
import hammerworksLight from "@/assets/sprites/cohesive/night/hammerworks.webp";
import smokehouseImg from "@/assets/sprites/cohesive/smokehouse.webp";
import smokehouseLight from "@/assets/sprites/cohesive/night/smokehouse.webp";
import saltquayImg from "@/assets/sprites/cohesive/saltquay.webp";
import saltquayLight from "@/assets/sprites/cohesive/night/saltquay.webp";
import woodcamp from "@/assets/sprites/cohesive/woodcamp.webp";
// Steingrube: the painted field of boulders (approved by Stephan 2026-12-01; docs/steingrube-grafik-einbindung.md); no windows, deliberately unlit
import quarryImg from "@/assets/sprites/cohesive/quarry.webp";
import lodgeLight from "@/assets/sprites/cohesive/night/lodge.webp";
import herbhutLight from "@/assets/sprites/cohesive/night/herbhut.webp";
import woodcampLight from "@/assets/sprites/cohesive/night/woodcamp.webp";
import granaryLight from "@/assets/sprites/cohesive/night/granary.webp";
import guildhallLight from "@/assets/sprites/cohesive/night/guildhall.webp";
import harborLight from "@/assets/sprites/cohesive/night/harbor.webp";
import hutLight from "@/assets/sprites/cohesive/night/grain-hut.webp";
import infirmaryLight from "@/assets/sprites/cohesive/night/infirmary.webp";
import firehouseLight from "@/assets/sprites/cohesive/night/firehouse.webp";
import guardhouseLight from "@/assets/sprites/cohesive/night/guardhouse.webp";
import innLight from "@/assets/sprites/cohesive/night/inn.webp";
import libraryLight from "@/assets/sprites/cohesive/night/library.webp";
import manufactoryLight from "@/assets/sprites/cohesive/night/manufactory.webp";
import markethallLight from "@/assets/sprites/cohesive/night/markethall.webp";
import millLight from "@/assets/sprites/cohesive/night/mill.webp";
import sawmillLight from "@/assets/sprites/cohesive/night/sawmill.webp";
import schoolLight from "@/assets/sprites/cohesive/night/school.webp";
import belfryLight from "@/assets/sprites/cohesive/night/belfry.webp";
import smithyLight from "@/assets/sprites/cohesive/night/smithy.webp";
import stationLight from "@/assets/sprites/cohesive/night/station.webp";
import steamworksLight from "@/assets/sprites/cohesive/night/steamworks.webp";

import townhallLight from "@/assets/sprites/cohesive/night/townhall.webp";
import fachwerkLight from "@/assets/sprites/cohesive/night/grain-fachwerk.webp";
import steinhausLight from "@/assets/sprites/cohesive/night/grain-steinhaus.webp";
import handwerkerLight from "@/assets/sprites/cohesive/night/grain-handwerker.webp";
import townhouseLight from "@/assets/sprites/cohesive/night/townhouse.webp";
import townhouse2Light from "@/assets/sprites/cohesive/night/townhouse2.webp";
import patricianLight from "@/assets/sprites/cohesive/night/grain-patrician.webp";
import villaLight from "@/assets/sprites/cohesive/night/grain-villa.webp";
import tenementLight from "@/assets/sprites/cohesive/night/tenement.webp";
import gatehouseLight from "@/assets/sprites/cohesive/night/gatehouse.webp";
import warehouseLight from "@/assets/sprites/cohesive/night/warehouse.webp";
import watermillLight from "@/assets/sprites/cohesive/night/watermill.webp";
import workshopLight from "@/assets/sprites/cohesive/night/workshop.webp";

import cottageHill from "@/assets/sprites/cohesive/workshop-cottage.webp";
import fachwerkHill from "@/assets/sprites/cohesive/workshop-fachwerk.webp";
import patricianHill from "@/assets/sprites/cohesive/workshop-patrician.webp";
import cottageCoast from "@/assets/sprites/cohesive/gateway-cottage.webp";
import fachwerkCoast from "@/assets/sprites/cohesive/gateway-fachwerk.webp";
import patricianCoast from "@/assets/sprites/cohesive/gateway-patrician.webp";
import cottageHillLight from "@/assets/sprites/cohesive/night/workshop-cottage.webp";
import fachwerkHillLight from "@/assets/sprites/cohesive/night/workshop-fachwerk.webp";
import patricianHillLight from "@/assets/sprites/cohesive/night/workshop-patrician.webp";
import cottageCoastLight from "@/assets/sprites/cohesive/night/gateway-cottage.webp";
import fachwerkCoastLight from "@/assets/sprites/cohesive/night/gateway-fachwerk.webp";
import patricianCoastLight from "@/assets/sprites/cohesive/night/gateway-patrician.webp";
import hutHill from "@/assets/sprites/cohesive/workshop-hut.webp";
import hutCoast from "@/assets/sprites/cohesive/gateway-hut.webp";
import craftHill from "@/assets/sprites/cohesive/workshop-handwerker.webp";
import craftCoast from "@/assets/sprites/cohesive/gateway-handwerker.webp";
import farmHill from "@/assets/sprites/cohesive/workshop-farmhouse.webp";
import farmCoast from "@/assets/sprites/cohesive/gateway-farmhouse.webp";
import hutHillLight from "@/assets/sprites/cohesive/night/workshop-hut.webp";
import hutCoastLight from "@/assets/sprites/cohesive/night/gateway-hut.webp";
import craftHillLight from "@/assets/sprites/cohesive/night/workshop-handwerker.webp";
import craftCoastLight from "@/assets/sprites/cohesive/night/gateway-handwerker.webp";
import farmHillLight from "@/assets/sprites/cohesive/night/workshop-farmhouse.webp";
import farmCoastLight from "@/assets/sprites/cohesive/night/gateway-farmhouse.webp";
import barnHill from "@/assets/sprites/cohesive/workshop-barn.webp";
import barnCoast from "@/assets/sprites/cohesive/gateway-barn.webp";
import barnHillLight from "@/assets/sprites/cohesive/night/workshop-barn.webp";
import barnCoastLight from "@/assets/sprites/cohesive/night/gateway-barn.webp";
import steinHill from "@/assets/sprites/cohesive/workshop-steinhaus.webp";
import steinCoast from "@/assets/sprites/cohesive/gateway-steinhaus.webp";
import steinHillLight from "@/assets/sprites/cohesive/night/workshop-steinhaus.webp";
import steinCoastLight from "@/assets/sprites/cohesive/night/gateway-steinhaus.webp";
import villaHill from "@/assets/sprites/cohesive/workshop-villa.webp";
import villaCoast from "@/assets/sprites/cohesive/gateway-villa.webp";
import villaHillLight from "@/assets/sprites/cohesive/night/workshop-villa.webp";
import villaCoastLight from "@/assets/sprites/cohesive/night/gateway-villa.webp";
import townHill from "@/assets/sprites/cohesive/workshop-townhouse.webp";
import townHillLight from "@/assets/sprites/cohesive/night/workshop-townhouse.webp";
import townHill2 from "@/assets/sprites/cohesive/workshop-townhouse2.webp";
import townHill2Light from "@/assets/sprites/cohesive/night/workshop-townhouse2.webp";
import townCoast from "@/assets/sprites/cohesive/gateway-townhouse.webp";
import townCoastLight from "@/assets/sprites/cohesive/night/gateway-townhouse.webp";
import townCoast2 from "@/assets/sprites/cohesive/gateway-townhouse2.webp";
import townCoast2Light from "@/assets/sprites/cohesive/night/gateway-townhouse2.webp";

import grainFarmhouse2 from "@/assets/sprites/cohesive/grain-farmhouse-2.webp";
import grainFarmhouse2Light from "@/assets/sprites/cohesive/night/grain-farmhouse-2.webp";
import grainFarmhouse3 from "@/assets/sprites/cohesive/grain-farmhouse-3.webp";
import grainFarmhouse3Light from "@/assets/sprites/cohesive/night/grain-farmhouse-3.webp";
import workshopFarmhouse2 from "@/assets/sprites/cohesive/workshop-farmhouse-2.webp";
import workshopFarmhouse2Light from "@/assets/sprites/cohesive/night/workshop-farmhouse-2.webp";
import workshopFarmhouse3 from "@/assets/sprites/cohesive/workshop-farmhouse-3.webp";
import workshopFarmhouse3Light from "@/assets/sprites/cohesive/night/workshop-farmhouse-3.webp";
import gatewayFarmhouse2 from "@/assets/sprites/cohesive/gateway-farmhouse-2.webp";
import gatewayFarmhouse2Light from "@/assets/sprites/cohesive/night/gateway-farmhouse-2.webp";
import gatewayFarmhouse3 from "@/assets/sprites/cohesive/gateway-farmhouse-3.webp";
import gatewayFarmhouse3Light from "@/assets/sprites/cohesive/night/gateway-farmhouse-3.webp";
import grainCottage2 from "@/assets/sprites/cohesive/grain-cottage-2.webp";
import grainCottage2Light from "@/assets/sprites/cohesive/night/grain-cottage-2.webp";
import grainCottage3 from "@/assets/sprites/cohesive/grain-cottage-3.webp";
import grainCottage3Light from "@/assets/sprites/cohesive/night/grain-cottage-3.webp";
import workshopCottage2 from "@/assets/sprites/cohesive/workshop-cottage-2.webp";
import workshopCottage2Light from "@/assets/sprites/cohesive/night/workshop-cottage-2.webp";
import workshopCottage3 from "@/assets/sprites/cohesive/workshop-cottage-3.webp";
import workshopCottage3Light from "@/assets/sprites/cohesive/night/workshop-cottage-3.webp";
import gatewayCottage2 from "@/assets/sprites/cohesive/gateway-cottage-2.webp";
import gatewayCottage2Light from "@/assets/sprites/cohesive/night/gateway-cottage-2.webp";
import gatewayCottage3 from "@/assets/sprites/cohesive/gateway-cottage-3.webp";
import gatewayCottage3Light from "@/assets/sprites/cohesive/night/gateway-cottage-3.webp";

import grainHandwerker2 from "@/assets/sprites/cohesive/grain-handwerker-2.webp";
import grainHandwerker2Light from "@/assets/sprites/cohesive/night/grain-handwerker-2.webp";
import grainHandwerker3 from "@/assets/sprites/cohesive/grain-handwerker-3.webp";
import grainHandwerker3Light from "@/assets/sprites/cohesive/night/grain-handwerker-3.webp";
import grainPatrician2 from "@/assets/sprites/cohesive/grain-patrician-2.webp";
import grainPatrician2Light from "@/assets/sprites/cohesive/night/grain-patrician-2.webp";
import grainPatrician3 from "@/assets/sprites/cohesive/grain-patrician-3.webp";
import grainPatrician3Light from "@/assets/sprites/cohesive/night/grain-patrician-3.webp";
import workshopHandwerker2 from "@/assets/sprites/cohesive/workshop-handwerker-2.webp";
import workshopHandwerker2Light from "@/assets/sprites/cohesive/night/workshop-handwerker-2.webp";
import workshopHandwerker3 from "@/assets/sprites/cohesive/workshop-handwerker-3.webp";
import workshopHandwerker3Light from "@/assets/sprites/cohesive/night/workshop-handwerker-3.webp";
import workshopPatrician2 from "@/assets/sprites/cohesive/workshop-patrician-2.webp";
import workshopPatrician2Light from "@/assets/sprites/cohesive/night/workshop-patrician-2.webp";
import workshopPatrician3 from "@/assets/sprites/cohesive/workshop-patrician-3.webp";
import workshopPatrician3Light from "@/assets/sprites/cohesive/night/workshop-patrician-3.webp";
import gatewayHandwerker2 from "@/assets/sprites/cohesive/gateway-handwerker-2.webp";
import gatewayHandwerker2Light from "@/assets/sprites/cohesive/night/gateway-handwerker-2.webp";
import gatewayHandwerker3 from "@/assets/sprites/cohesive/gateway-handwerker-3.webp";
import gatewayHandwerker3Light from "@/assets/sprites/cohesive/night/gateway-handwerker-3.webp";
import gatewayPatrician2 from "@/assets/sprites/cohesive/gateway-patrician-2.webp";
import gatewayPatrician2Light from "@/assets/sprites/cohesive/night/gateway-patrician-2.webp";
import gatewayPatrician3 from "@/assets/sprites/cohesive/gateway-patrician-3.webp";
import gatewayPatrician3Light from "@/assets/sprites/cohesive/night/gateway-patrician-3.webp";
// Spital (Gemeindebau, three stages on one canvas): approved paintings, registered below in civicPaintings
import spital1 from "@/assets/sprites/cohesive/spital1.webp";
import spital1Light from "@/assets/sprites/cohesive/night/spital1.webp";
import spital2 from "@/assets/sprites/cohesive/spital2.webp";
import spital2Light from "@/assets/sprites/cohesive/night/spital2.webp";
import spital3 from "@/assets/sprites/cohesive/spital3.webp";
import spital3Light from "@/assets/sprites/cohesive/night/spital3.webp";
// Waage (Gemeindebau, two stages on one canvas): Waagehaus, + Tretradkran; registered below in civicPaintings
import waage1 from "@/assets/sprites/cohesive/waage1.webp";
import waage1Light from "@/assets/sprites/cohesive/night/waage1.webp";
import waage2 from "@/assets/sprites/cohesive/waage2.webp";
import waage2Light from "@/assets/sprites/cohesive/night/waage2.webp";


/** `night`: aligned light-only mask (same crop) or null = deliberately unlit. Single source of day/night pairs. */
type Sprite = { url: string; night: string | null; crop: [number, number, number, number]; width: number; base: number; image?: HTMLImageElement };
// Alpha bounds remove unequal transparent margins. Width is in world pixels, not screen pixels.
const sprites: Partial<Record<Kind, Sprite>> = {
  campfire: { url: campfire, night: null, crop: [0, 0, 480, 346], width: 7, base: 2.4 },
  hut: { url: hut, night: hutLight, crop: [0, 0, 480, 392], width: 17, base: 4.6 },
  coop: { url: coop, night: null, crop: [0, 0, 413, 480], width: 9, base: 3 },
  fence: { url: fence, night: null, crop: [0, 0, 480, 236], width: 11, base: 3 },
  chapel: { url: chapel, night: chapelLight, crop: [0, 0, 474, 480], width: 21, base: 4 },
  watermill: { url: watermill, night: watermillLight, crop: [0, 0, 480, 478], width: 28, base: 4 },
  harbor: { url: harbor, night: harborLight, crop: [0, 0, 480, 427], width: 26, base: 4 },
  stall: { url: stall, night: null, crop: [0, 0, 480, 480], width: 10, base: 4 },
  townhall: { url: townhall, night: townhallLight, crop: [0, 0, 423, 480], width: 31, base: 4 },
  seat1: { url: seat1, night: seat1Light, crop: [0, 0, 480, 439], width: 22, base: 4 },
  seat2: { url: seat2, night: seat2Light, crop: [0, 0, 480, 446], width: 26, base: 4 },
  seat3: { url: seat3, night: seat3Light, crop: [0, 0, 372, 480], width: 26, base: 4 },
  manufactory: { url: manufactory, night: manufactoryLight, crop: [0, 0, 480, 480], width: 31, base: 4 },
  steamworks: { url: steamworks, night: steamworksLight, crop: [0, 0, 480, 480], width: 27, base: 4 },
  station: { url: station, night: stationLight, crop: [0, 0, 416, 480], width: 27, base: 4 },
  suburb: { url: patrician, night: patricianLight, crop: [0, 0, 340, 480], width: 20, base: 4 },
  farmhouse: { url: farmhouse, night: farmhouseLight, crop: [0, 0, 480, 449], width: 22, base: 6.5 },
  cottage: { url: cottage, night: cottageLight, crop: [0, 0, 480, 466], width: 21.5, base: 4.4 },
  barn: { url: barn, night: barnLight, crop: [0, 0, 475, 480], width: 15, base: 5 },
  church: { url: church, night: churchLight, crop: [0, 0, 428, 480], width: 32, base: 5 },
  mill: { url: mill, night: millLight, crop: [0, 0, 477, 779], width: 16, base: 4 },
  inn: { url: inn, night: innLight, crop: [0, 0, 480, 427], width: 26, base: 5 },
  bakery: { url: bakery, night: bakeryLight, crop: [0, 0, 480, 422], width: 23, base: 5 },
  townhouse: { url: townhouse, night: townhouseLight, crop: [0, 0, 394, 480], width: 17, base: 4 },
  townhouse2: { url: townhouse2, night: townhouse2Light, crop: [0, 0, 412, 480], width: 17, base: 4 },
  fachwerk: { url: fachwerk, night: fachwerkLight, crop: [0, 0, 384, 480], width: 23, base: 4 },
  steinhaus: { url: steinhaus, night: steinhausLight, crop: [0, 0, 334, 480], width: 19, base: 4 },
  handwerker: { url: handwerker, night: handwerkerLight, crop: [0, 0, 480, 447], width: 21, base: 4 },
  patrician: { url: patrician, night: patricianLight, crop: [0, 0, 340, 480], width: 23, base: 4 },
  villa: { url: villa, night: villaLight, crop: [0, 0, 480, 406], width: 26, base: 4 },
  tenement: { url: tenement, night: tenementLight, crop: [0, 0, 480, 461], width: 26, base: 4 },
  workshop: { url: workshop, night: workshopLight, crop: [0, 0, 480, 433], width: 23, base: 5 },
  smithy: { url: smithy, night: smithyLight, crop: [0, 0, 480, 379], width: 23, base: 5 },
  warehouse: { url: warehouse, night: warehouseLight, crop: [0, 0, 480, 343], width: 29, base: 5 },
  factory: { url: factory, night: factoryLight, crop: [0, 0, 480, 474], width: 62, base: 4 },
  sawmill: { url: sawmill, night: sawmillLight, crop: [0, 0, 480, 382], width: 28, base: 5 },
  well: { url: well, night: null, crop: [0, 0, 349, 480], width: 6, base: 3.8 },
  market: { url: market, night: null, crop: [0, 0, 990, 665], width: 26, base: 5 },
  hay: { url: hay, night: null, crop: [0, 0, 966, 827], width: 13, base: 3 },
  fishery: { url: fishery, night: fisheryLight, crop: [0, 0, 480, 391], width: 22, base: 4 },
  lodge: { url: lodge, night: lodgeLight, crop: [0, 0, 480, 400], width: 21, base: 4 },
  backhaus: { url: backhausImg, night: backhausLight, crop: [0, 0, 480, 389], width: 18, base: 4 },
  herberge: { url: herbergeImg, night: herbergeLight, crop: [0, 0, 470, 480], width: 22, base: 4 },
  beginenhof: { url: beginenhofImg, night: beginenhofLight, crop: [0, 0, 480, 374], width: 64, base: 4 },
  badestube: { url: badestubeImg, night: badestubeLight, crop: [0, 0, 480, 376], width: 22, base: 4 },
  bigstore: { url: bigstoreImg, night: bigstoreLight, crop: [0, 0, 459, 480], width: 24, base: 4 },
  millrow: { url: millrowImg, night: millrowLight, crop: [0, 0, 480, 377], width: 27, base: 4 },
  stonemason: { url: stonemasonImg, night: stonemasonLight, crop: [0, 0, 480, 456], width: 24, base: 4 },
  hammerworks: { url: hammerworksImg, night: hammerworksLight, crop: [0, 0, 414, 480], width: 23, base: 4 },
  smokehouse: { url: smokehouseImg, night: smokehouseLight, crop: [0, 0, 480, 418], width: 25, base: 4 },
  saltquay: { url: saltquayImg, night: saltquayLight, crop: [0, 0, 472, 480], width: 26, base: 4 },
  herbhut: { url: herbhut, night: herbhutLight, crop: [0, 0, 480, 463], width: 19, base: 4 },
  woodcamp: { url: woodcamp, night: woodcampLight, crop: [0, 0, 480, 427], width: 24, base: 4 },
  // open pit, no windows: deliberately unlit (night: null)
  quarry: { url: quarryImg, night: null, crop: [0, 0, 480, 397], width: 24, base: 4 },
  granary: { url: granary, night: granaryLight, crop: [0, 0, 408, 480], width: 25, base: 4 },
  infirmary: { url: infirmary, night: infirmaryLight, crop: [0, 0, 442, 480], width: 25, base: 4 },
  firerack: { url: firerack, night: null, crop: [0, 0, 390, 480], width: 17, base: 3 },
  firehouse: { url: firehouse, night: firehouseLight, crop: [0, 0, 446, 480], width: 22, base: 4 },
  guardhouse: { url: guardhouse, night: guardhouseLight, crop: [0, 0, 429, 480], width: 21, base: 4 },
  school: { url: school, night: schoolLight, crop: [0, 0, 474, 480], width: 25, base: 4 },
  belfry: { url: belfry, night: belfryLight, crop: [0, 0, 195, 480], width: 13, base: 3 },
  theater: { url: theater, night: theaterLight, crop: [0, 0, 466, 480], width: 31, base: 4 },
  opera: { url: opera, night: operaLight, crop: [0, 0, 463, 480], width: 35, base: 4 },
  university: { url: university, night: universityLight, crop: [0, 0, 480, 454], width: 66, base: 4 },
  exchange: { url: exchange, night: exchangeLight, crop: [0, 0, 472, 480], width: 33, base: 4 },
  orangery: { url: orangery, night: orangeryLight, crop: [0, 0, 480, 468], width: 60, base: 4 },
  harvesthall: { url: harvesthall, night: harvesthallLight, crop: [0, 0, 480, 419], width: 28, base: 4 },
  guildtower: { url: guildtower, night: guildtowerLight, crop: [0, 0, 293, 480], width: 17, base: 3 },
  lighthouse: { url: lighthouse, night: lighthouseLight, crop: [0, 0, 352, 480], width: 20, base: 4 },
  gatehouse: { url: gatehouse, night: gatehouseLight, crop: [0, 0, 295, 480], width: 24, base: 4 },
  markethall: { url: markethall, night: markethallLight, crop: [0, 0, 480, 429], width: 30, base: 4 },
  guildhall: { url: guildhall, night: guildhallLight, crop: [0, 0, 339, 480], width: 21, base: 4 },
  library: { url: library, night: libraryLight, crop: [0, 0, 429, 480], width: 26, base: 4 },
  dairy: { url: dairy, night: dairyLight, crop: [0, 0, 480, 391], width: 24, base: 4 },
};

/** Gemeindebau paintings of the Spital chain (Krankensaal, + Kapelle, + Wirtschaftshof) and the Waage chain
 *  (Waagehaus, + Tretradkran), keyed by civic stage — since G0 each stage is also the map Kind of its picture: the
 *  chain stands on the tile its player chose (world.ts civicView, civic-site.ts) and shows the stage that stands; a
 *  stage under construction is this painting revealed from the bottom (E7). They are kept apart from `sprites` so they
 *  are not preloaded for every visitor: the image is loaded when a Gemeindebau is first drawn.
 *  One canvas per chain: every stage is 480 px wide with the same ground anchor (bottom edge), the first stage stays at
 *  the same pixels and later stages only add their part — so one width and base fit a whole chain and a later stage
 *  can be revealed over the standing one (spital-grafiken.test.ts, waage-grafiken.test.ts). */
export type CivicPainting = "spital1" | "spital2" | "spital3" | "waage1" | "waage2";
export const civicPaintings: Record<CivicPainting, Omit<Sprite, "image">> = {
  spital1: { url: spital1, night: spital1Light, crop: [0, 0, 480, 265], width: 26, base: 4 },
  spital2: { url: spital2, night: spital2Light, crop: [0, 0, 480, 277], width: 26, base: 4 },
  // the yard is unlit: its mask is the stage-2 mask, kept as an own file (a mask never serves two paintings)
  spital3: { url: spital3, night: spital3Light, crop: [0, 0, 480, 277], width: 26, base: 4 },
  waage1: { url: waage1, night: waage1Light, crop: [0, 0, 480, 361], width: 24, base: 4 },
  // the crane is unlit: its mask is the stage-1 mask, kept as an own file (a mask never serves two paintings)
  waage2: { url: waage2, night: waage2Light, crop: [0, 0, 480, 361], width: 24, base: 4 },
};

/** Placement preview sizing: a thin prop (the fire rack) would disappear over the pulsing footprint
 *  at its painted size, so its ghost floats a little larger. Paint-only — the finished building keeps
 *  the width in the registry above. */
export const GHOST_WIDTH: Partial<Record<Kind, number>> = { firerack: 18 };

const nightImages: Partial<Record<Kind, HTMLImageElement>> = {};
export const hasNightSprite = (kind: Kind) => Boolean(spriteOf(kind)?.night);

/** Painting of a kind; the Gemeindebau stages (kinds spital1…waage2) live in civicPaintings and are loaded on first use. */
const spriteOf = (kind: Kind, _style?: HouseStyle): Sprite | undefined => sprites[kind] ?? (civicPaintings as Partial<Record<Kind, Sprite>>)[kind];
const draftStyle = (_kind: Kind, style: HouseStyle | undefined, _variant: number) => style;

/** Town-character house styles (stone hill towns, brick harbour towns); same width, base and night framing as the base kind,
 * purely visual: households, taxes and rank use the base kind. Plains (grain) keep the classic art. */
export type HouseStyle = "workshop" | "gateway";
type StyleSlot = "cottage" | "fachwerk" | "patrician" | "hut" | "handwerker" | "farmhouse" | "barn" | "steinhaus" | "villa" | "townhouse" | "townhouse2";
const STYLE_OF: Partial<Record<Kind, StyleSlot>> = { cottage: "cottage", fachwerk: "fachwerk", steinhaus: "steinhaus", villa: "villa", patrician: "patrician", hut: "hut", handwerker: "handwerker", farmhouse: "farmhouse", barn: "barn", townhouse: "townhouse", townhouse2: "townhouse2" };
type Styled = { day: string; night: string; crop: [number, number, number, number]; /** painted with its door on the opposite facade: mirrored so it faces the road like its siblings */ mirror?: boolean; image?: HTMLImageElement; light?: HTMLImageElement };
const styled: Record<HouseStyle, Record<StyleSlot, Styled>> = {
  workshop: { cottage: { day: cottageHill, night: cottageHillLight, crop: [0, 0, 469, 480] }, fachwerk: { day: fachwerkHill, night: fachwerkHillLight, crop: [0, 0, 396, 480] }, patrician: { day: patricianHill, night: patricianHillLight, crop: [0, 0, 272, 480] },
    hut: { day: hutHill, night: hutHillLight, crop: [0, 0, 453, 480] }, handwerker: { day: craftHill, night: craftHillLight, crop: [0, 0, 480, 442] }, farmhouse: { day: farmHill, night: farmHillLight, crop: [0, 0, 480, 456] }, barn: { day: barnHill, night: barnHillLight, crop: [0, 0, 480, 440] },
    steinhaus: { day: steinHill, night: steinHillLight, crop: [0, 0, 343, 480] }, villa: { day: villaHill, night: villaHillLight, crop: [0, 0, 480, 406] },
    townhouse: { day: townHill, night: townHillLight, crop: [0, 0, 411, 480] }, townhouse2: { day: townHill2, night: townHill2Light, crop: [0, 0, 381, 480] } },
  gateway: { cottage: { day: cottageCoast, night: cottageCoastLight, crop: [0, 0, 480, 450] }, fachwerk: { day: fachwerkCoast, night: fachwerkCoastLight, crop: [0, 0, 397, 480] }, patrician: { day: patricianCoast, night: patricianCoastLight, crop: [0, 0, 271, 480] },
    hut: { day: hutCoast, night: hutCoastLight, crop: [0, 0, 448, 480] }, handwerker: { day: craftCoast, night: craftCoastLight, crop: [0, 0, 480, 457] }, farmhouse: { day: farmCoast, night: farmCoastLight, crop: [0, 0, 480, 452] }, barn: { day: barnCoast, night: barnCoastLight, crop: [0, 0, 480, 334] },
    steinhaus: { day: steinCoast, night: steinCoastLight, crop: [0, 0, 338, 480] }, villa: { day: villaCoast, night: villaCoastLight, crop: [0, 0, 480, 410] },
    // the harbour towns keep the former town houses until their own brick ones are painted (docs/grafik/auftraege/14-stadthaus.md)
    townhouse: { day: townCoast, night: townCoastLight, crop: [0, 0, 345, 480] }, townhouse2: { day: townCoast2, night: townCoast2Light, crop: [0, 0, 422, 480] } },
};
const styledBase = (kind: Kind, style?: HouseStyle) => { const k = style ? STYLE_OF[kind] : undefined; return k && style ? styled[style][k] : undefined; };
/** Alternative paintings of the commonest homes, per building style ("grain" = classic plains art). Slot 0 is always the
 * existing art; listed entries fill slots 1 and 2. Same width/base as the base kind, purely visual — households use the kind. */
export const VARIANT_KINDS = ["farmhouse", "cottage", "handwerker", "patrician"] as const;
export const VARIANT_COUNT = 3;
type VariantKind = (typeof VARIANT_KINDS)[number];
const variants: Record<VariantKind, Record<"grain" | HouseStyle, Styled[]>> = {
  farmhouse: { grain: [{ day: grainFarmhouse2, night: grainFarmhouse2Light, crop: [0, 0, 480, 450] }, { day: grainFarmhouse3, night: grainFarmhouse3Light, crop: [0, 0, 480, 452] }], workshop: [{ day: workshopFarmhouse2, night: workshopFarmhouse2Light, crop: [0, 0, 480, 479] }, { day: workshopFarmhouse3, night: workshopFarmhouse3Light, crop: [0, 0, 480, 452] }], gateway: [{ day: gatewayFarmhouse2, night: gatewayFarmhouse2Light, crop: [0, 0, 480, 462] }, { day: gatewayFarmhouse3, night: gatewayFarmhouse3Light, crop: [0, 0, 480, 453] }] },
  cottage: { grain: [{ day: grainCottage2, night: grainCottage2Light, crop: [0, 0, 478, 480] }, { day: grainCottage3, night: grainCottage3Light, crop: [0, 0, 480, 458] }], workshop: [{ day: workshopCottage2, night: workshopCottage2Light, crop: [0, 0, 475, 480] }, { day: workshopCottage3, night: workshopCottage3Light, crop: [0, 0, 480, 471] }], gateway: [{ day: gatewayCottage2, night: gatewayCottage2Light, crop: [0, 0, 480, 469] }, { day: gatewayCottage3, night: gatewayCottage3Light, crop: [0, 0, 480, 456] }] },
  handwerker: { grain: [{ day: grainHandwerker2, night: grainHandwerker2Light, crop: [0, 0, 480, 460] }, { day: grainHandwerker3, night: grainHandwerker3Light, crop: [0, 0, 480, 468] }], workshop: [{ day: workshopHandwerker2, night: workshopHandwerker2Light, crop: [0, 0, 480, 444] }, { day: workshopHandwerker3, night: workshopHandwerker3Light, crop: [0, 0, 480, 453] }], gateway: [{ day: gatewayHandwerker2, night: gatewayHandwerker2Light, crop: [0, 0, 480, 470] }, { day: gatewayHandwerker3, night: gatewayHandwerker3Light, crop: [0, 0, 480, 444] }] },
  patrician: { grain: [{ day: grainPatrician2, night: grainPatrician2Light, crop: [0, 0, 346, 480] }, { day: grainPatrician3, night: grainPatrician3Light, crop: [0, 0, 344, 480] }], workshop: [{ day: workshopPatrician2, night: workshopPatrician2Light, crop: [0, 0, 275, 480] }, { day: workshopPatrician3, night: workshopPatrician3Light, crop: [0, 0, 269, 480] }], gateway: [{ day: gatewayPatrician2, night: gatewayPatrician2Light, crop: [0, 0, 264, 480] }, { day: gatewayPatrician3, night: gatewayPatrician3Light, crop: [0, 0, 271, 480] }] },
};
/** Which of the VARIANT_COUNT paintings a tile shows (0 = original art); `variant` is the tile's stable hash. */
export const variantSlot = (variant: number) => Math.min(VARIANT_COUNT - 1, Math.floor(variant * 997) % VARIANT_COUNT);
const styledOf = (kind: Kind, style?: HouseStyle, variant?: number) => {
  const vs = (variants as Partial<Record<Kind, Record<string, Styled[]>>>)[kind]?.[style ?? "grain"];
  const slot = variant === undefined ? 0 : variantSlot(variant);
  return (slot > 0 ? vs?.[slot - 1] : undefined) ?? styledBase(kind, style);
};
export const variantPaintingCount = (kind: VariantKind, style: "grain" | HouseStyle) => 1 + variants[kind][style].length;
/** Mobile networks drop downloads; a failed image retries with backoff instead of staying blank all session. */
const load = (url: string) => {
  const im = new Image(); im.decoding = "async"; let tries = 0;
  im.onerror = () => { if (++tries > 3) return; setTimeout(() => { im.src = `${url}${url.includes("?") ? "&" : "?"}r=${tries}`; }, 4000 * tries); };
  im.src = url; setRoof(im, buildingPicture(url)); return im;
};
const ready = (im?: HTMLImageElement) => !!(im?.complete && im.naturalWidth);

/** Image URL of a building, for previews in menus. */
export const spriteUrl = (kind: Kind) => spriteOf(kind)?.url;
/** Browser images are created only when the canvas draws, never during SSR. */
/** Drawn width/height and ground offset of a building sprite (null while unknown). */
const HOME_SIZE: ReadonlySet<string> = new Set(["hut", "farmhouse", "cottage", "townhouse", "townhouse2", "fachwerk", "steinhaus", "handwerker", "patrician", "villa", "tenement", "suburb"]);
/** Homes vary ±4 % in size (rows keep an even eaves line), other buildings ±3 %. */
/** Homes are drawn larger so doors and yards read true beside villagers (realistic scale). */
const HOME_GROW = 1.15;
const scaleOf = (kind: Kind, variant: number) => HOME_SIZE.has(kind) ? HOME_GROW * (0.96 + variant * 0.08) : 0.97 + variant * 0.06;
/** Own world width of single paintings whose doors would otherwise not suit the villagers (docs/grafik/STILVORLAGE.md, S2);
 *  every other painting keeps the width of its kind. Keys as in paintingKey. */
const PAINTING_WIDTH: Readonly<Record<string, number>> = { handwerker: 21, "grain-handwerker-2": 20.5, "grain-handwerker-3": 20, "workshop-handwerker": 21.7, "workshop-handwerker-2": 22.6, "workshop-handwerker-3": 21, "gateway-handwerker": 21, "gateway-handwerker-2": 20.8, "gateway-handwerker-3": 21.7, cottage: 18.4, "grain-cottage-2": 19.3, "grain-cottage-3": 19.3, "gateway-cottage": 20.5, "gateway-cottage-2": 19.8, "gateway-cottage-3": 20, "workshop-cottage": 18.9, "workshop-cottage-2": 19, "workshop-cottage-3": 19.7, farmhouse: 23.6, "grain-farmhouse-2": 22.8, "grain-farmhouse-3": 23, "workshop-farmhouse": 22.8, "workshop-farmhouse-2": 22.2, "workshop-farmhouse-3": 22.8, "gateway-farmhouse": 23, "gateway-farmhouse-2": 22.9, "gateway-farmhouse-3": 22.8, fachwerk: 23.3, "workshop-fachwerk": 23.3, "gateway-fachwerk": 23.3, townhouse: 22.8, townhouse2: 22.8, "workshop-townhouse": 22.8, "workshop-townhouse2": 20.8, "gateway-townhouse": 19.1, "gateway-townhouse2": 22.8 };
const widthOf = (sprite: Sprite, kind: Kind, style: HouseStyle | undefined, variant: number) => (PAINTING_WIDTH[paintingKey(kind, style, variant)] ?? sprite.width) * scaleOf(kind, variant);
export function spriteBox(kind: Kind, variant: number, style?: HouseStyle): { w: number; h: number; base: number } | null {
  style = draftStyle(kind, style, variant);
  const sprite = spriteOf(kind, style); if (!sprite) return null;
  const [, , sw, sh] = styledOf(kind, style, variant)?.crop ?? sprite.crop, w = widthOf(sprite, kind, style, variant);
  return { w, h: w * sh / sw, base: sprite.base };
}
/** Paintings that already carry painted ground (yard, paving, garden, stacks) — every other building gets a soft contact
 * shadow derived from its own silhouette, so hard-cut plinths never float. Keys: kind, `<style>-<kind>`, `<style>-<kind>-<slot>`. */
const GROUNDED = new Set(["quarry", "campfire", "chapel", "barn", "villa", "tenement", "sawmill", "beginenhof", "orangery", "stonemason", "saltquay", "herbhut", "woodcamp",
  "infirmary", "firehouse", "guardhouse", "school", "university", "exchange", "lighthouse", "hay", "well", "market", "steinhaus",
  "workshop-villa", "workshop-steinhaus",
  "gateway-villa", "gateway-steinhaus"]);
const paintingKey = (kind: Kind, style: HouseStyle | undefined, variant: number) => {
  const slot = (variants as Partial<Record<Kind, unknown>>)[kind] ? variantSlot(variant) : 0;
  if (slot > 0) return `${style ?? "grain"}-${kind}-${slot + 1}`;
  return style && STYLE_OF[kind] ? `${style}-${kind}` : kind;
};
export const needsGroundShadow = (kind: Kind, style: HouseStyle | undefined, variant: number) => (style = draftStyle(kind, style, variant), true) && !GROUNDED.has(paintingKey(kind, style, variant));
const shadows = new WeakMap<HTMLImageElement, HTMLCanvasElement | null>();
/** Blurred dark copy of the painting's lowest band (its footing), cached per image. */
function shadowOf(im: HTMLImageElement): HTMLCanvasElement | null {
  if (shadows.has(im)) return shadows.get(im)!;
  let cv: HTMLCanvasElement | null = null;
  if (typeof document !== "undefined") {
    const W = im.naturalWidth, H = im.naturalHeight, pad = 24, band = Math.round(H * 0.3);
    cv = document.createElement("canvas"); cv.width = W + pad * 2; cv.height = band + pad * 2;
    const g = cv.getContext("2d");
    if (g) {
      const tmp = document.createElement("canvas"); tmp.width = W; tmp.height = band; const t = tmp.getContext("2d")!;
      t.drawImage(im, 0, H - band, W, band, 0, 0, W, band);
      t.globalCompositeOperation = "source-in"; t.fillStyle = "rgb(28,24,14)"; t.fillRect(0, 0, W, band);
      // fade upwards: only the footing casts the shadow
      t.globalCompositeOperation = "destination-in"; const fade = t.createLinearGradient(0, 0, 0, band); fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "rgba(0,0,0,1)"); t.fillStyle = fade; t.fillRect(0, 0, W, band);
      g.filter = "blur(9px)"; g.drawImage(tmp, pad, pad); g.filter = "blur(4px)"; g.drawImage(tmp, pad, pad);
    } else cv = null;
  }
  shadows.set(im, cv); return cv;
}
export function drawGroundShadow(c: CanvasRenderingContext2D, im: HTMLImageElement, left: number, top: number, width: number, height: number) {
  const sh = shadowOf(im); if (!sh) return;
  const k = width / im.naturalWidth, band = height * 0.3, a = c.globalAlpha;
  c.globalAlpha = a * 0.55;
  c.drawImage(sh, left - 24 * k + width * 0.012, top + height - band - 24 * k + height * 0.012, sh.width * k, sh.height * k);
  c.globalAlpha = a;
}
/** `reveal` < 1 draws only the lower part of the building (walls rising on a construction site).
 *  `widthOverride` paints the painting at a given world width (placement ghosts of thin props). */
export function drawBuildingSprite(c: CanvasRenderingContext2D, kind: Kind, x: number, y: number, variant: number, reveal = 1, flip = false, style?: HouseStyle, widthOverride?: number): boolean {
  style = draftStyle(kind, style, variant);
  const sprite = spriteOf(kind, style);
  if (!sprite || typeof Image === "undefined") return false;
  if (!sprite.image) {
    sprite.image = load(sprite.url);
  }
  const st = styledOf(kind, style, variant);
  if (st && !st.image) st.image = load(st.day);
  const image = st && ready(st.image) && st.image ? st.image : sprite.image;
  if (image === st?.image && st.mirror) flip = !flip;
  if (!image.complete || !image.naturalWidth) return true; // still loading: draw nothing, never the old vector art
  const [, , sw, sh] = image === st?.image ? st.crop : sprite.crop;
  const width = widthOverride ?? widthOf(sprite, kind, style, variant);
  const height = width * sh / sw;
  // fast path (most houses): unmirrored, finished, no moving parts — one drawImage, no save()/restore()
  if (reveal >= 1 && !flip && kind !== "mill" && kind !== "watermill" && kind !== "campfire") {
    if (!c.imageSmoothingEnabled) c.imageSmoothingEnabled = true;
    if (c.globalCompositeOperation === "source-over" && needsGroundShadow(kind, style, variant)) drawGroundShadow(c, image, x - width / 2, y + sprite.base - height, width, height);
    c.drawImage(seasonalImage(image), x - width / 2, y + sprite.base - height, width, height);
    return true;
  }
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  if (reveal < 1) { const top = y + sprite.base - height * reveal; c.beginPath(); c.rect(x - width, top, width * 2, height * 2); c.clip(); }
  const left = x - width / 2, top = y + sprite.base - height;
  if (flip) { c.translate(x * 2, 0); c.scale(-1, 1); }
  if (reveal >= 1 && c.globalCompositeOperation === "source-over" && needsGroundShadow(kind, style, variant)) drawGroundShadow(c, image, left, top, width, height);
  c.drawImage(seasonalImage(image), left, top, width, height);
  // moving parts are drawn inside the same (possibly mirrored) frame, so mirrored mills keep turning
  if (reveal >= 1) animate(c, kind, left, top, width / sw, x * 7 + y * 13);
  c.restore();
  return true;
}

// ---- roof silhouette of the painting actually drawn (where a burning house's flames break through) ----
const PROF_W = 32, PROF_H = 64;
const profiles = new WeakMap<HTMLImageElement, Float32Array | null>();
/** Topmost opaque row (0..1 of the height) per column of a painting, measured once on a small copy. */
function profileOf(im: HTMLImageElement): Float32Array | null {
  if (profiles.has(im)) return profiles.get(im)!;
  if (typeof document === "undefined" || !im.complete || !im.naturalWidth) return null;
  let out: Float32Array | null = null;
  try {
    const cv = document.createElement("canvas"); cv.width = PROF_W; cv.height = PROF_H;
    const g = cv.getContext("2d", { willReadFrequently: true });
    if (g) {
      g.drawImage(im, 0, 0, PROF_W, PROF_H);
      const d = g.getImageData(0, 0, PROF_W, PROF_H).data; out = new Float32Array(PROF_W).fill(NaN);
      for (let x = 0; x < PROF_W; x++) for (let y = 0; y < PROF_H; y++) if (d[(y * PROF_W + x) * 4 + 3]! > 110) { out[x] = (y + 0.5) / PROF_H; break; }
    }
  } catch { out = null; }
  profiles.set(im, out); return out;
}
/** Roof line of the building as drawn at (x, y): the painting's world rectangle and, for a screen fraction u of its
 *  width (0 = left edge), the world point on the top silhouette. Same image, scale and mirroring as drawBuildingSprite;
 *  null while the painting is still loading. */
export function roofLine(kind: Kind, x: number, y: number, variant: number, flip = false, style?: HouseStyle): { left: number; top: number; width: number; height: number; at: (u: number) => [number, number] } | null {
  style = draftStyle(kind, style, variant);
  const sprite = spriteOf(kind, style); if (!sprite?.image) return null;
  const st = styledOf(kind, style, variant);
  const image = st && ready(st.image) && st.image ? st.image : sprite.image;
  if (!ready(image)) return null;
  if (image === st?.image && st.mirror) flip = !flip;
  const [, , sw, sh] = image === st?.image ? st.crop : sprite.crop;
  const width = widthOf(sprite, kind, style, variant), height = width * sh / sw, left = x - width / 2, top = y + sprite.base - height;
  const prof = profileOf(image); if (!prof) return null;
  const at = (u: number): [number, number] => {
    const col = Math.min(PROF_W - 1, Math.max(0, Math.floor((flip ? 1 - u : u) * PROF_W)));
    let v = prof[col]!;
    for (let k = 1; Number.isNaN(v) && k < PROF_W; k++) { const r = prof[Math.min(PROF_W - 1, col + k)]!, l = prof[Math.max(0, col - k)]!; v = Number.isNaN(r) ? l : r; }
    return [left + u * width, top + (Number.isNaN(v) ? 0.3 : v) * height];
  };
  return { left, top, width, height, at };
}

/** Placement of the painting actually drawn (same image choice, size and mirroring as drawBuildingSprite): its key, world
 *  corner and world units per painting pixel. Null while it is still loading. */
export function paintingFrame(kind: Kind, x: number, y: number, variant: number, flip = false, style?: HouseStyle): { key: string; left: number; top: number; scale: number; flip: boolean } | null {
  style = draftStyle(kind, style, variant);
  const sprite = spriteOf(kind, style), st = styledOf(kind, style, variant);
  if (!sprite || !ready(st ? st.image : sprite.image)) return null;
  const [, , sw, sh] = st?.crop ?? sprite.crop, width = widthOf(sprite, kind, style, variant), scale = width / sw;
  return { key: paintingKey(kind, style, variant), left: x - width / 2, top: y + sprite.base - sh * scale, scale, flip: st?.mirror ? !flip : flip };
}

/** The light-only layer uses exactly the daylight sprite's framing, scale and mirroring. */
export function drawBuildingNight(c: CanvasRenderingContext2D, kind: Kind, x: number, y: number, variant: number, intensity: number, flip = false, style?: HouseStyle) {
  style = draftStyle(kind, style, variant);
  const st = styledOf(kind, style, variant);
  if (st && !st.light) st.light = load(st.night);
  const own = !!st && ready(st.image) && ready(st.light);
  if (st && !own) return; // never pair a variant's walls with another painting's windows
  if (!own && !ready(spriteOf(kind, style)?.image)) return; // never light windows before their walls are painted
  if (!own && !nightImages[kind] && spriteOf(kind)?.night) nightImages[kind] = load(spriteOf(kind)!.night!);
  const image = own ? st?.light : nightImages[kind], box = spriteBox(kind, variant, own ? style : undefined);
  if (!image?.complete || !image.naturalWidth || !box) return;
  if (own && st?.mirror) flip = !flip;
  c.save();
  c.globalAlpha *= intensity;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  if (flip) { c.translate(x * 2, 0); c.scale(-1, 1); }
  c.drawImage(image, x - box.w / 2, y + box.base - box.h, box.w, box.h);
  c.restore();
}

/** Every day painting with its night mask (or null = deliberately unlit) — read by the mask audit test and the Figure-Lab. */
export type NightPair = { key: string; kind: Kind | CivicPainting; style: "grain" | HouseStyle; slot: number; day: string; night: string | null; crop: [number, number, number, number]; mirror: boolean };
export function nightPairs(): NightPair[] {
  const out: NightPair[] = [];
  for (const [k, sp] of Object.entries(sprites)) if (sp) out.push({ key: k, kind: k as Kind, style: "grain", slot: 0, day: sp.url, night: sp.night, crop: sp.crop, mirror: false });
  for (const [k, sp] of Object.entries(civicPaintings)) out.push({ key: k, kind: k as CivicPainting, style: "grain", slot: 0, day: sp.url, night: sp.night, crop: sp.crop, mirror: false });
  for (const [style, set] of Object.entries(styled)) for (const [k, v] of Object.entries(set)) out.push({ key: `${style}-${k}`, kind: k as Kind, style: style as HouseStyle, slot: 0, day: v.day, night: v.night, crop: v.crop, mirror: !!v.mirror });
  for (const [k, sets] of Object.entries(variants)) for (const [style, list] of Object.entries(sets)) list.forEach((v, i) => out.push({ key: `${style}-${k}-${i + 2}`, kind: k as Kind, style: style as "grain" | HouseStyle, slot: i + 1, day: v.day, night: v.night, crop: v.crop, mirror: !!v.mirror }));
  return out;
}

/** Starts loading every building image right away so towns appear complete. */
export function preloadBuildingSprites() {
  if (typeof Image === "undefined") return;
  // walls first, window masks afterwards — small masks must never overtake the day paintings
  for (const s of Object.values(sprites)) if (s && !s.image) s.image = load(s.url);
  for (const set of Object.values(styled)) for (const v of Object.values(set)) v.image ??= load(v.day);
  for (const sets of Object.values(variants)) for (const entries of Object.values(sets)) for (const v of entries) v.image ??= load(v.day);
  for (const [kind, sp] of Object.entries(sprites)) { const k = kind as Kind, url = sp?.night; if (url && !nightImages[k]) nightImages[k] = load(url); }
  for (const set of Object.values(styled)) for (const v of Object.values(set)) v.light ??= load(v.night);
  for (const sets of Object.values(variants)) for (const entries of Object.values(sets)) for (const v of entries) v.light ??= load(v.night);
}
if (typeof window !== "undefined") { const go = () => setTimeout(preloadBuildingSprites, 300); if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true }); }

// ---- living overlays: moving parts painted over the still sprites (pure functions of clock time) ----
let animT = 0;
/** Set once per frame by the renderer so every overlay shares the same clock. */
export function setSpriteTime(t: number) { animT = t; }
let sailsImg: HTMLImageElement | undefined;
if (typeof Image !== "undefined") { sailsImg = new Image(); sailsImg.decoding = "async"; sailsImg.src = millSails; }
let wheelImg: HTMLImageElement | undefined;
if (typeof Image !== "undefined") { wheelImg = new Image(); wheelImg.decoding = "async"; wheelImg.src = waterWheelUrl; }

function animate(c: CanvasRenderingContext2D, kind: Kind, left: number, top: number, k: number, sd: number) {
  const t = animT, P = (u: number, v: number): [number, number] => [left + u * k, top + v * k];
  if (kind === "mill") millSailsAt(c, ...P(33, 149), 480 * k * 1.45, t, sd);
  else if (kind === "watermill") waterWheel(c, ...P(370, 304), 72 * k, t, sd);
  else if (kind === "campfire") flames(c, ...P(168, 200), 150 * k, t, sd);
}

function millSailsAt(c: CanvasRenderingContext2D, x: number, y: number, d: number, t: number, sd: number) {
  if (!sailsImg?.complete || !sailsImg.naturalWidth) return;
  // integrated angle: steady ~19 s per turn with gentle gusts (multiplying t by a gust factor made it spin wildly)
  const a = t / 3000 - (0.25 * 9000 / 3000) * Math.cos(t / 9000 + sd) + sd;
  c.save(); c.translate(x, y);
  c.transform(0.62, 0.31, 0, 1, 0, 0); // sails parallel to the gable face (2:1 ground axis)
  c.rotate(a);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  c.drawImage(sailsImg, -d / 2, -d / 2, d, d);
  c.restore();
}

function waterWheel(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, sd: number) {
  const a = t / 1800 + sd;
  // the building sprite has an empty wheel pit with shaft; this is the only wheel. Its plane runs parallel to the
  // pit wall (screen down-right, +26.6°). Overshot: water drops on the top far side, so the wheel turns clockwise on screen.
  c.save(); c.translate(x, y); c.transform(0.58, 0.29, 0, 1, 0, 0); // plane along the down-right ground axis, perpendicular to the up-left shaft
  if (wheelImg?.complete && wheelImg.naturalWidth) {
    c.rotate(a); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.drawImage(seasonalImage(wheelImg), -r * 1.05, -r * 1.05, r * 2.1, r * 2.1);
  }
  c.restore();
  // water spilling over the paddles and splashing below
  for (let i = 0; i < 9; i++) {
    const ph = (t / 700 + i / 9 + sd * 0.1) % 1;
    const px = x + r * (0.55 + 0.15 * Math.sin(i * 2.3)), py = y - r * 0.9 + ph * r * 2;
    c.fillStyle = `rgba(215,232,238,${0.55 * (1 - ph)})`;
    c.fillRect(px, py, r * 0.035, r * 0.12);
  }
  for (let i = 0; i < 5; i++) {
    const ph = (t / 900 + i / 5) % 1;
    c.fillStyle = `rgba(230,240,240,${0.35 * (1 - ph)})`;
    c.beginPath(); c.ellipse(x + r * (0.2 + i * 0.12), y + r * 1.02, r * (0.06 + ph * 0.14), r * (0.025 + ph * 0.05), 0, 0, 7); c.fill();
  }
}

let flameImg: HTMLImageElement | undefined;
if (typeof Image !== "undefined") { flameImg = new Image(); flameImg.decoding = "async"; flameImg.src = flameUrl; }
/** Painted flame: a few tongues from the pre-rendered wavering strip (fire.ts), each with its own smooth intensity,
 *  lean and phase; frames crossfade so the motion never steps. The main tongue follows fireLevel(kind, t, sd) — the
 *  same value the caller uses for glow and cast light. */
export function paintedFlame(c: CanvasRenderingContext2D, x: number, y: number, h: number, t: number, sd: number, n = 3, kind: FireKind = "campfire") {
  const im = flameImg; if (!im?.complete || !im.naturalWidth) return;
  const strip = flameStrip(im); if (!strip) return;
  const F = FIRE[kind], ar = FLAME_W / FLAME_H, px = h * Math.hypot(c.getTransform().a, c.getTransform().b);
  // small on screen (forge, distant fires): medium resampling looks the same and costs far less than high
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = px < 60 ? "medium" : "high";
  for (let i = 0; i < n; i++) {
    const s = sd + i * 1.618, lvl = fireLevel(kind, t, s);
    const hh = h * (i === 0 ? 1 : 0.66 - i * 0.07) * swing(lvl, F.size), ww = hh * ar * (i === 0 ? 1 : 0.92);
    const lean = F.lean * (noise1((t / 1000) * 0.8, Math.floor(s * 7919) + 5) * 2 - 1);
    const side = i === 0 ? 0 : (i % 2 ? -1 : 1) * h * (0.14 + 0.03 * i), drift = h * 0.03 * (noise1((t / 1000) * 0.6, Math.floor(s * 7919) + 9) - 0.5);
    const ph = flamePhase(kind, t, s), f0 = Math.floor(ph), f1 = (f0 + 1) % FLAME_FRAMES, fr = ph - f0;
    c.save(); c.translate(x + side + drift, y);
    c.transform(i % 2 ? -1 : 1, 0, lean, 1, 0, 0);
    c.globalAlpha = i === 0 ? 1 : 0.88;
    c.drawImage(strip, f0 * FLAME_W, 0, FLAME_W, FLAME_H, -ww / 2, -hh, ww, hh);
    if (fr > 0.06) { // next frame laid over with rising weight: smooth motion, never a dimming blend
      c.globalAlpha *= fr;
      c.drawImage(strip, f1 * FLAME_W, 0, FLAME_W, FLAME_H, -ww / 2, -hh, ww, hh);
    }
    c.restore();
  }
  c.restore();
}

function flames(c: CanvasRenderingContext2D, x: number, y: number, h: number, t: number, sd: number) {
  c.save();
  // glow on stones and ground breathes with the flame (same intensity value)
  const lvl = fireLevel("campfire", t, sd);
  c.globalCompositeOperation = "lighter";
  soft(c, glowSprite(), x, y - h * 0.1, h * 0.9, 0.28 * swing(lvl, FIRE.campfire.glow));
  c.globalCompositeOperation = "source-over"; paintedFlame(c, x, y + h * 0.02, h * 0.62, t, sd, 3, "campfire");
  c.globalCompositeOperation = "lighter";
  // sparks rising and drifting, more of them when the fire surges
  for (let i = 0; i < 7; i++) {
    const ph = (t / 1400 + i / 7 + (sd % 1)) % 1;
    const sx = x + (noise1(t / 900 + i * 3.1, i) - 0.5) * h * 0.36 + ph * h * 0.12, sy = y - h * 0.3 - ph * h * 0.9;
    c.fillStyle = `rgba(255,${200 - ph * 80},90,${0.9 * (1 - ph) * (0.6 + 0.4 * lvl)})`;
    c.fillRect(sx, sy, h * 0.012, h * 0.012);
  }
  c.restore();
}
