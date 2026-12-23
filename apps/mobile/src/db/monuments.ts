import type { SQLiteDatabase } from 'expo-sqlite';

/** Whether the app can offer a monument to capture, as the pipeline decided. */
export type Readiness = 'ready' | 'approximate' | 'not_ready';

/** How rare a place is, the least known the rarest (SPEC §5.5). */
export type RarityTier = 'commun' | 'peu_commun' | 'rare' | 'légendaire';

/** What a list shows of a monument. */
export type MonumentSummary = {
  id: string;
  title: string;
  arrondissement: number | null;
  category: string | null;
  century: number | null;
  readiness: Readiness;
  /** None in a bundle written before the rarity step. */
  rarityTier: RarityTier | null;
};

export type Visibility = 'visible' | 'non_visible' | 'inconnu';

/** A source of a story page, with what its licence asks to show. */
export type StorySource = {
  label: string;
  url: string;
  licence: string;
};

/** A question of the quiz, with its right answer and the wrong ones. */
export type QuizQuestion = {
  question: string;
  answer: string;
  wrong: string[];
};

/** Something surprising about a place; its question, when the quiz asks one. */
export type Anecdote = {
  title: string;
  text: string;
  question: QuizQuestion | null;
};

/** Everything the page of a monument says about it. */
export type MonumentDetails = MonumentSummary & {
  /** The notice of a protected monument; none for a place that is not one. */
  merimeeId: string | null;
  /** The name of the notice, longer than the title the app shows; none without a notice. */
  officialTitle: string | null;
  address: string | null;
  architects: string[];
  wikidataQid: string | null;
  /** The title of the article of the French Wikipedia that speaks of it. */
  wikipedia: string | null;
  /** « classé » or « inscrit »; none for a place that is not protected. */
  protection: string | null;
  visibility: Visibility;
  /** The story page, drafted from its sources (SPEC §5.4); none until one is written. */
  summary: string | null;
  story: string | null;
  didYouKnow: string | null;
  storySources: StorySource[];
  /** Whether a person has read the story page. */
  storyReviewed: boolean;
  anecdotes: Anecdote[];
};

/** A photo of a monument on Wikimedia Commons, with what its licence asks to show. */
export type MonumentPhoto = {
  rank: number;
  thumbUrl: string;
  pageUrl: string;
  author: string | null;
  licence: string | null;
};

/** A monument and the point where the map marks it. */
export type MonumentPlace = MonumentSummary & {
  lat: number;
  lon: number;
};

/** The height and width, in degrees, of the squares that the map groups monuments by. */
export type Grid = {
  latStep: number;
  lonStep: number;
};

/** Whole squares of a grid, from one corner to the other. */
export type CellRange = {
  firstRow: number;
  lastRow: number;
  firstColumn: number;
  lastColumn: number;
};

/** The monuments of one square: how many, around which point, and which one when alone. */
export type MonumentCell = {
  row: number;
  column: number;
  count: number;
  lat: number;
  lon: number;
  /** The monuments of the square that can be captured. */
  capturableIds: string[];
  monument: MonumentPlace | null;
};

/** A monument that can be captured, with what tells whether it is aimed at. */
export type CapturableMonument = MonumentSummary & {
  /** How far it may be captured from, in metres, whatever the accuracy of the GPS. */
  reachM: number;
  /** Its outline, as the GeoJSON multipolygon that the pipeline wrote. */
  footprint: string;
  /** What the capture tells of it, when its story page is written. */
  summary: string | null;
};

export type Bounds = {
  south: number;
  north: number;
  west: number;
  east: number;
};

const SUMMARIES = `
  select id, title, arrondissement, category, century, readiness, rarity_tier as rarityTier
  from monuments
`;

const PLACES = `
  select id, title, arrondissement, category, century, readiness, rarity_tier as rarityTier,
    lat, lon
  from monuments
  where lat between $south and $north and lon between $west and $east
`;

const ALL_PLACES = `
  select id, title, arrondissement, category, century, readiness, rarity_tier as rarityTier,
    lat, lon
  from monuments
`;

// Paris lies north and east of the origin, so truncating is rounding down.
// The columns of a monument are only read from a square that holds one.
const CELLS = `
  select
    cast(lat / $latStep as integer) as cell_row,
    cast(lon / $lonStep as integer) as cell_column,
    count(*) as count,
    avg(lat) as lat,
    avg(lon) as lon,
    min(id) as id,
    min(title) as title,
    min(arrondissement) as arrondissement,
    min(category) as category,
    min(century) as century,
    min(readiness) as readiness,
    min(rarity_tier) as rarityTier,
    group_concat(case when readiness <> 'not_ready' then id end) as capturable_ids
  from monuments
  where cast(lat / $latStep as integer) between $firstRow and $lastRow
    and cast(lon / $lonStep as integer) between $firstColumn and $lastColumn
  group by cell_row, cell_column
`;

const FOOTPRINT = 'select footprint from monuments where id = $id';

const DETAILS = `
  select
    id, title, arrondissement, category, century, readiness,
    rarity_tier as rarityTier,
    merimee_id as merimeeId,
    official_title as officialTitle,
    address,
    architects,
    wikidata_qid as wikidataQid,
    wikipedia,
    protection,
    visibility,
    summary_fr as summary,
    story_fr as story,
    did_you_know_fr as didYouKnow,
    story_sources as storySources,
    story_reviewed as storyReviewed,
    anecdotes
  from monuments
  where id = $id
`;

const PHOTOS = `
  select rank, thumb_url as thumbUrl, page_url as pageUrl, author, licence
  from photos
  where monument_id = $id
  order by rank
`;

// The box of each footprint, widened by the distance at which the monument
// may be captured, tells whether a place is close enough to consider it.
const CAPTURABLE_AROUND = `
  select
    id, title, arrondissement, category, century, readiness,
    rarity_tier as rarityTier,
    capture_reach_m as reachM,
    footprint,
    summary_fr as summary
  from monuments
  where readiness <> 'not_ready'
    and $lat between min_lat - (max(capture_reach_m, $leastReach) + $margin) / $metresPerLat
                 and max_lat + (max(capture_reach_m, $leastReach) + $margin) / $metresPerLat
    and $lon between min_lon - (max(capture_reach_m, $leastReach) + $margin) / $metresPerLon
                 and max_lon + (max(capture_reach_m, $leastReach) + $margin) / $metresPerLon
`;

const METRES_PER_DEGREE = 111_195;

// The bundle writes the architects as a JSON array.
type DetailsRow = Omit<
  MonumentDetails,
  'architects' | 'storySources' | 'storyReviewed' | 'anecdotes'
> & {
  anecdotes: string | null;
  architects: string;
  storySources: string | null;
  storyReviewed: number | null;
};

type CellRow = MonumentPlace & {
  cell_row: number;
  cell_column: number;
  count: number;
  capturable_ids: string | null;
};

export async function listMonuments(db: SQLiteDatabase): Promise<MonumentSummary[]> {
  return db.getAllAsync<MonumentSummary>(SUMMARIES);
}

/** Every place of the app, with its reference point. */
export async function listAllPlaces(db: SQLiteDatabase): Promise<MonumentPlace[]> {
  return db.getAllAsync<MonumentPlace>(ALL_PLACES);
}

/** How many places the app knows. */
export async function countMonuments(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>('select count(*) as count from monuments');
  return row?.count ?? 0;
}

/** A photo of Wikimedia Commons with the place it shows, for the credits. */
export type PhotoCredit = {
  monumentId: string;
  title: string;
  rank: number;
  pageUrl: string;
  author: string | null;
  licence: string | null;
};

/** Every photo of the app with its author and licence, by place. */
export async function listPhotoCredits(db: SQLiteDatabase): Promise<PhotoCredit[]> {
  return db.getAllAsync<PhotoCredit>(
    `select p.monument_id as monumentId, m.title, p.rank, p.page_url as pageUrl, p.author, p.licence
     from photos p
     join monuments m on m.id = p.monument_id
     order by p.monument_id, p.rank`,
  );
}

/** Every monument marked inside the bounds. */
export async function listPlaces(db: SQLiteDatabase, bounds: Bounds): Promise<MonumentPlace[]> {
  return db.getAllAsync<MonumentPlace>(PLACES, {
    $south: bounds.south,
    $north: bounds.north,
    $west: bounds.west,
    $east: bounds.east,
  });
}

/** The squares of the grid that hold monuments, each counted once and whole. */
export async function listCells(
  db: SQLiteDatabase,
  grid: Grid,
  range: CellRange,
): Promise<MonumentCell[]> {
  const rows = await db.getAllAsync<CellRow>(CELLS, {
    $latStep: grid.latStep,
    $lonStep: grid.lonStep,
    $firstRow: range.firstRow,
    $lastRow: range.lastRow,
    $firstColumn: range.firstColumn,
    $lastColumn: range.lastColumn,
  });
  return rows.map(({ cell_row, cell_column, count, capturable_ids, ...place }) => ({
    row: cell_row,
    column: cell_column,
    count,
    lat: place.lat,
    lon: place.lon,
    capturableIds: capturable_ids === null ? [] : capturable_ids.split(','),
    monument: count === 1 ? place : null,
  }));
}

/** The outline of a monument, as the GeoJSON multipolygon that the pipeline wrote. */
export async function getFootprint(db: SQLiteDatabase, id: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ footprint: string }>(FOOTPRINT, { $id: id });
  return row?.footprint ?? null;
}

export async function getMonument(db: SQLiteDatabase, id: string): Promise<MonumentDetails | null> {
  const row = await db.getFirstAsync<DetailsRow>(DETAILS, { $id: id });
  return (
    row && {
      ...row,
      architects: JSON.parse(row.architects) as string[],
      storySources: row.storySources ? (JSON.parse(row.storySources) as StorySource[]) : [],
      storyReviewed: row.storyReviewed === 1,
      anecdotes: row.anecdotes ? (JSON.parse(row.anecdotes) as Anecdote[]) : [],
    }
  );
}

/** The photos of a monument, the best one first. */
export async function listPhotos(db: SQLiteDatabase, id: string): Promise<MonumentPhoto[]> {
  return db.getAllAsync<MonumentPhoto>(PHOTOS, { $id: id });
}

/**
 * The monuments that may be captured from a place or from `marginM` around it.
 * `leastReachM` is the distance within which any monument can be captured.
 */
export async function listCapturableAround(
  db: SQLiteDatabase,
  place: { latitude: number; longitude: number },
  leastReachM: number,
  marginM: number,
): Promise<CapturableMonument[]> {
  return db.getAllAsync<CapturableMonument>(CAPTURABLE_AROUND, {
    $lat: place.latitude,
    $lon: place.longitude,
    $leastReach: leastReachM,
    $margin: marginM,
    $metresPerLat: METRES_PER_DEGREE,
    $metresPerLon: METRES_PER_DEGREE * Math.cos((place.latitude * Math.PI) / 180),
  });
}

/** The monuments with these identifiers, in no particular order. */
export async function listMonumentsByIds(
  db: SQLiteDatabase,
  ids: readonly string[],
): Promise<MonumentSummary[]> {
  if (ids.length === 0) {
    return [];
  }
  const marks = ids.map(() => '?').join(', ');
  return db.getAllAsync<MonumentSummary>(`${SUMMARIES} where id in (${marks})`, [...ids]);
}

/** How many monuments the bundle offers to capture. */
export async function countCapturable(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    "select count(*) as count from monuments where readiness <> 'not_ready'",
  );
  return row?.count ?? 0;
}

/** The vector of a reference photo, written on 8 bits in the bundle. */
export type ReferenceVector = {
  rank: number;
  /** Multiplied by `scale`, the bytes make a vector of length 1. */
  scale: number;
  levels: Int8Array;
};

type VectorRow = { monumentId: string; rank: number; scale: number; vector: Uint8Array };

/** Read the bytes of a vector as SQLite gives them. */
function toLevels(blob: Uint8Array): Int8Array {
  return new Int8Array(blob.buffer, blob.byteOffset, blob.byteLength);
}

/** The vectors of the reference photos of every place, by place: some 1.5 MB. */
export async function listReferenceVectors(
  db: SQLiteDatabase,
): Promise<Map<string, ReferenceVector[]>> {
  const rows = await db.getAllAsync<VectorRow>(
    `select monument_id as monumentId, rank, scale, vector from reference_vectors
     order by monument_id, rank`,
  );
  const vectors = new Map<string, ReferenceVector[]>();
  for (const row of rows) {
    const list = vectors.get(row.monumentId) ?? [];
    list.push({ rank: row.rank, scale: row.scale, levels: toLevels(row.vector) });
    vectors.set(row.monumentId, list);
  }
  return vectors;
}

/** A first photo of a monument, with the vector that the pipeline gave it. */
export type ReferenceSample = ReferenceVector & {
  id: string;
  title: string;
  thumbUrl: string;
};

/** The first photos of `count` monuments, always the same, with their vectors. */
export async function listReferenceSamples(
  db: SQLiteDatabase,
  count: number,
): Promise<ReferenceSample[]> {
  const rows = await db.getAllAsync<Omit<VectorRow, 'monumentId'> & ReferenceSample>(
    `select m.id, m.title, p.thumb_url as thumbUrl, v.rank, v.scale, v.vector
     from photos p
     join reference_vectors v on v.monument_id = p.monument_id and v.rank = p.rank
     join monuments m on m.id = p.monument_id
     where p.rank = 1
     order by m.id
     limit $count`,
    { $count: count },
  );
  return rows.map(({ vector, ...row }) => ({ ...row, levels: toLevels(vector) }));
}
