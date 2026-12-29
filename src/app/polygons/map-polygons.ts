import { MapPolygonGMP } from '../interface/Polygon';
import { adjustPolygonVisibilityOnZoom } from '../utils/dynamic-zoom';
import { andrijevicaPolygonDelimiter } from './sandzak/andrijevica';
import { beranePolygonDelimiter } from './sandzak/berane';
import { bijeloPoljePolygonDelimiter } from './sandzak/bijeloPolje';
import { gusinjePolygonDelimiter } from './sandzak/gusinje';
import { novaVarosPolygonDelimiter } from './sandzak/novaVaros';
import { noviPazarPolygonDelimiter } from './sandzak/noviPazar';
import { petnjicaPolygonDelimiter } from './sandzak/petnjica';
import { plavPolygonDelimiter } from './sandzak/plav';
import { pljevljaPolygonDelimiter } from './sandzak/pljevlja';
import { pribojPolygonDelimiter } from './sandzak/priboj';
import { prijepoljePolygonDelimiter } from './sandzak/prijepolje';
import { rozajePolygonDelimiter } from './sandzak/rozaje';
import { sjenicaPolygonDelimiter } from './sandzak/sjenica';
import { tutinPolygonDelimiter } from './sandzak/tutin';

const SANDZAK_POLYGONS: readonly MapPolygonGMP[] = [
  { delimiter: noviPazarPolygonDelimiter, name: 'noviPazarPolygon' },
  { delimiter: tutinPolygonDelimiter, name: 'tutinPolygon' },
  { delimiter: sjenicaPolygonDelimiter, name: 'sjenicaPolygon' },
  { delimiter: novaVarosPolygonDelimiter, name: 'novaVarosPolygon' },
  { delimiter: prijepoljePolygonDelimiter, name: 'prijepoljePolygon' },
  { delimiter: pribojPolygonDelimiter, name: 'pribojPolygon' },
  { delimiter: rozajePolygonDelimiter, name: 'rozajePolygon' },
  { delimiter: beranePolygonDelimiter, name: 'beranePolygon' },
  { delimiter: petnjicaPolygonDelimiter, name: 'petnjicaPolygon' },
  { delimiter: andrijevicaPolygonDelimiter, name: 'andrijevicaPolygon' },
  { delimiter: bijeloPoljePolygonDelimiter, name: 'bijeloPoljePolygon' },
  { delimiter: plavPolygonDelimiter, name: 'plavPolygon' },
  { delimiter: pljevljaPolygonDelimiter, name: 'pljevljaPolygon' },
  { delimiter: gusinjePolygonDelimiter, name: 'gusinjePolygon' },
];

const POLYGON_STYLE: google.maps.PolygonOptions = {
  geodesic: true,
  clickable: false,
  strokeColor: '#0f2b30',
  strokeOpacity: 0.85,
  strokeWeight: 2,
  fillColor: '#194248',
  fillOpacity: 0.25,
};

export class PolygonsBoundaries {
  private readonly polygons = new Map<string, google.maps.Polygon>();
  private readonly zoomCleanupFns: Array<() => void> = [];

  constructor(private readonly map: google.maps.Map) {}

  /**
   * Draws all municipality boundary polygons on the map (idempotent).
   */
  drawPolygons(): void {
    if (this.polygons.size > 0) {
      this.setAllVisible(true);
      return;
    }

    for (const item of SANDZAK_POLYGONS) {
      const polygon = this.createPolygon(item.delimiter);
      polygon.setMap(this.map);
      const cleanupZoom = adjustPolygonVisibilityOnZoom(this.map, polygon);
      this.zoomCleanupFns.push(cleanupZoom);
      this.polygons.set(item.name, polygon);
    }
  }

  /**
   * Retrieves a specific polygon instance by name (e.g. 'rozajePolygon').
   */
  getPolygon(name: string): google.maps.Polygon | undefined {
    return this.polygons.get(name);
  }

  /**
   * Toggles visibility of all municipality polygons on the map.
   */
  setAllVisible(visible: boolean): void {
    const targetMap = visible ? this.map : null;
    this.polygons.forEach((polygon) => polygon.setMap(targetMap));
  }

  /**
   * Removes all polygons and cleans up their event listeners.
   */
  clearPolygons(): void {
    this.zoomCleanupFns.forEach((cleanup) => cleanup());
    this.zoomCleanupFns.length = 0;

    this.polygons.forEach((polygon) => {
      google.maps.event.clearInstanceListeners(polygon);
      polygon.setMap(null);
    });
    this.polygons.clear();
  }

  private createPolygon(
    paths: google.maps.LatLngLiteral[],
  ): google.maps.Polygon {
    return new google.maps.Polygon({
      ...POLYGON_STYLE,
      paths,
    });
  }
}
