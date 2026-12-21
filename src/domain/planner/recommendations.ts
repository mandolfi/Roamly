/**
 * Destination recommendations now live in the discovery catalog
 * (src/domain/discovery/catalog.ts). This module re-exports them so existing
 * imports keep working with the same signatures:
 *   recommendDestinations(opportunity, profile, limit)
 *   TravelProfileSignals / DestinationSuggestion (extended, backward compatible)
 */
export {
  DESTINATION_CATALOG,
  findAlternatives,
  getDestination,
  recommendDestinations,
} from "../discovery/catalog";
export type {
  CatalogDestination,
  DestinationSuggestion,
  TravelProfileSignals,
} from "../discovery/catalog";
