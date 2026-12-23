/**
 * Curated destination photos, checked by eye one by one (free licences: Unsplash and Pexels).
 * A trip gets the photo of the nearest place within PLACE_RADIUS_KM, otherwise its country's photo,
 * otherwise the photo of its trip type.
 */
type P = readonly [name: string, lat: number, lng: number, country: string, src: string];

const u = (id: string) => `u:${id}`;
const x = (id: number) => `p:${id}`;

export const PLACES: readonly P[] = [
  // Italy
  ["Roma", 41.9028, 12.4964, "IT", u("1552832230-c0197dd311b5")],
  ["Città del Vaticano", 41.9022, 12.4539, "IT", u("1531572753322-ad063cecc140")],
  ["Venezia", 45.4408, 12.3155, "IT", u("1514890547357-a9ee288728e0")],
  ["Firenze", 43.7696, 11.2558, "IT", u("1541370976299-4d24ebbc9077")],
  ["Pisa", 43.7228, 10.4017, "IT", u("1543429776-2782fc8e1acd")],
  ["Siena", 43.3188, 11.3308, "IT", x(15891009)],
  ["Val d'Orcia", 43.0606, 11.6, "IT", x(30855265)],
  ["Cinque Terre", 44.1461, 9.6439, "IT", u("1516483638261-f4dbaf036963")],
  ["Milano", 45.4642, 9.19, "IT", x(15207537)],
  ["Lago di Como", 45.9853, 9.2577, "IT", x(745204)],
  ["Lago di Garda", 45.4925, 10.6085, "IT", x(733148)],
  ["Riva del Garda", 45.8858, 10.8418, "IT", x(39918248)],
  ["Verona", 45.4384, 10.9916, "IT", x(6749297)],
  ["Bologna", 44.4949, 11.3426, "IT", x(36917092)],
  ["Trieste", 45.6495, 13.7768, "IT", x(20754649)],
  ["Dolomiti di Braies", 46.6943, 12.0855, "IT", u("1476514525535-07fb3b4ae5f1")],
  ["Val Gardena", 46.5577, 11.7225, "IT", x(17686197)],
  ["Napoli", 40.8518, 14.2681, "IT", x(30305404)],
  ["Costiera Amalfitana", 40.6333, 14.6029, "IT", u("1612698093158-e07ac200d44e")],
  ["Capri", 40.5532, 14.2222, "IT", x(18782344)],
  ["Matera", 40.6664, 16.6043, "IT", x(25524428)],
  ["Polignano a Mare", 40.9958, 17.2196, "IT", x(19143333)],
  ["Palermo", 38.1157, 13.3615, "IT", x(35786541)],
  ["Taormina", 37.8516, 15.2853, "IT", x(33618207)],
  ["Sardegna", 40.1209, 9.0129, "IT", x(29011885)],
  // Germany
  ["Berlin", 52.52, 13.405, "DE", u("1560969184-10fe8719e047")],
  ["München", 48.1351, 11.582, "DE", u("1595867818082-083862f3d630")],
  ["Neuschwanstein", 47.5576, 10.7498, "DE", u("1534313314376-a72289b6181e")],
  ["Hamburg", 53.5511, 9.9937, "DE", x(21815283)],
  ["Köln", 50.9375, 6.9603, "DE", x(28079669)],
  ["Dresden", 51.0504, 13.7373, "DE", x(25347409)],
  ["Nürnberg", 49.4521, 11.0767, "DE", x(18024007)],
  ["Lindau", 47.5462, 9.6844, "DE", x(19996184)],
  ["Schwarzwald", 48.0, 8.2, "DE", x(34255746)],
  ["Rügen", 54.4, 13.45, "DE", x(30358910)],
  // Austria
  ["Wien", 48.2082, 16.3738, "AT", u("1516550893923-42d28e5677af")],
  ["Salzburg", 47.8095, 13.055, "AT", x(34134199)],
  ["Hallstatt", 47.5622, 13.6493, "AT", x(14974640)],
  ["Innsbruck", 47.2692, 11.4041, "AT", x(5052366)],
  // Switzerland
  ["Zürich", 47.3769, 8.5417, "CH", u("1515488764276-beab7607c1e6")],
  // France
  ["Paris", 48.8566, 2.3522, "FR", u("1502602898657-3e91760cbb34")],
  ["Strasbourg", 48.5734, 7.7521, "FR", x(22591531)],
  ["Nice", 43.7102, 7.262, "FR", x(18071382)],
  ["Provence", 43.83, 5.78, "FR", u("1499002238440-d264edd596ec")],
  ["Bonifacio", 41.3874, 9.1593, "FR", x(31384821)],
  // Spain and Portugal
  ["Barcelona", 41.3874, 2.1686, "ES", u("1583422409516-2895a77efded")],
  ["Madrid", 40.4168, -3.7038, "ES", u("1539037116277-4db20889f2d4")],
  ["Sevilla", 37.3891, -5.9845, "ES", x(291851)],
  ["Valencia", 39.4699, -0.3763, "ES", x(21628195)],
  ["Mallorca", 39.6953, 3.0176, "ES", x(41079163)],
  ["Tenerife", 28.2916, -16.6291, "ES", x(15472927)],
  ["Lisboa", 38.7223, -9.1393, "PT", u("1585208798174-6cedd86e019a")],
  ["Porto", 41.1579, -8.6291, "PT", u("1555881400-74d7acaacd8b")],
  ["Algarve", 37.0894, -8.4, "PT", x(36768614)],
  // Croatia and Slovenia
  ["Dubrovnik", 42.6507, 18.0944, "HR", x(580897)],
  ["Split", 43.5081, 16.4402, "HR", x(18759978)],
  ["Rovinj", 45.0812, 13.6387, "HR", x(24974792)],
  ["Bled", 46.3683, 14.1146, "SI", x(29376557)],
  ["Ljubljana", 46.0569, 14.5058, "SI", x(6594360)],
  // Greece and Malta
  ["Athína", 37.9838, 23.7275, "GR", u("1555993539-1732b0258235")],
  ["Santorini", 36.3932, 25.4615, "GR", u("1570077188670-e3a8d69ac5ff")],
  ["Mykonos", 37.4467, 25.3289, "GR", u("1601581875309-fafbf2d3ed3a")],
  ["Valletta", 35.8989, 14.5146, "MT", x(30150458)],
  // Central and northern Europe
  ["Praha", 50.0755, 14.4378, "CZ", u("1519677100203-a0e668c92439")],
  ["Budapest", 47.4979, 19.0402, "HU", u("1565426873118-a17ed65d74b9")],
  ["Warszawa", 52.2297, 21.0122, "PL", u("1519197924294-4ba991a11128")],
  ["Amsterdam", 52.3676, 4.9041, "NL", u("1534351590666-13e3e96b5017")],
  ["Brugge", 51.2093, 3.2247, "BE", x(3633115)],
  ["København", 55.6761, 12.5683, "DK", u("1513622470522-26c3c8a854bc")],
  ["Stockholm", 59.3293, 18.0686, "SE", u("1509356843151-3e7d96241e11")],
  ["Lofoten", 68.2, 13.6, "NO", u("1527004013197-933c4bb611b3")],
  ["Ísland", 63.6156, -19.9885, "IS", u("1476610182048-b716b8518aae")],
  ["London", 51.5072, -0.1276, "GB", u("1513635269975-59663e0ac1ad")],
  ["Edinburgh", 55.9533, -3.1883, "GB", u("1506377585622-bedcbb027afc")],
  ["Dublin", 53.3498, -6.2603, "IE", x(13157974)],
  ["İstanbul", 41.0082, 28.9784, "TR", u("1524231757912-21f4fe3a7200")],
  // Further away
  ["New York", 40.7128, -74.006, "US", u("1496442226666-8d4d0e62e6e9")],
  ["Tokyo", 35.6762, 139.6503, "JP", u("1540959733332-eab4deabeeaf")],
];

/** One photo per country, for places the library does not know. */
export const COUNTRY_PHOTO: Record<string, string> = {
  IT: x(30855265), DE: u("1534313314376-a72289b6181e"), AT: x(14974640), CH: u("1515488764276-beab7607c1e6"),
  FR: u("1502602898657-3e91760cbb34"), ES: u("1583422409516-2895a77efded"), PT: u("1585208798174-6cedd86e019a"),
  HR: x(580897), SI: x(29376557), GR: u("1570077188670-e3a8d69ac5ff"), MT: x(30150458), CZ: u("1519677100203-a0e668c92439"),
  HU: u("1565426873118-a17ed65d74b9"), PL: u("1519197924294-4ba991a11128"), NL: u("1534351590666-13e3e96b5017"),
  BE: x(3633115), DK: u("1513622470522-26c3c8a854bc"), SE: u("1509356843151-3e7d96241e11"), NO: u("1527004013197-933c4bb611b3"),
  IS: u("1476610182048-b716b8518aae"), GB: u("1513635269975-59663e0ac1ad"), IE: x(13157974), TR: u("1524231757912-21f4fe3a7200"),
  US: u("1496442226666-8d4d0e62e6e9"), JP: u("1540959733332-eab4deabeeaf"),
};

/** Full image URL and credit for a library source, at the given width. */
export function photoSrc(src: string, w = 1600): { url: string; credit: string } {
  const [kind, id] = [src.slice(0, 1), src.slice(2)];
  return kind === "u"
    ? { url: `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`, credit: "Unsplash" }
    : { url: `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`, credit: "Pexels" };
}
