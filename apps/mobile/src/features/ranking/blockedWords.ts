// The words refused in a pseudonym, without accents or capitals: the server has
// the same (supabase/migrations/*_moderate_pseudonyms.sql) and has the last word.

/** Refused even inside a longer word. */
export const BLOCKED_INSIDE: readonly string[] = [
  'asshole', 'bamboula', 'bitch', 'bougnoul', 'branleur', 'chinetoque', 'conard', 'conasse',
  'connard', 'connasse', 'couille', 'encule', 'faggot', 'fuck', 'hitler', 'nigga', 'nigger',
  'niquetamere', 'partouze', 'pedophile', 'petasse', 'pouffiasse', 'putain', 'salope',
  'sodomi', 'tafiole', 'tarlouze', 'violeur', 'youpin',
];

/** Refused only as a whole word: « con » is an insult, « Falcon » is not. */
export const BLOCKED_ALONE: readonly string[] = [
  'admin', 'administrateur', 'batard', 'bicot', 'bite', 'bites', 'bordel', 'chatte', 'chier',
  'con', 'conne', 'cons', 'cul', 'cunt', 'daesh', 'fdp', 'gouine', 'jihad', 'kkk', 'merde',
  'moderateur', 'nazi', 'nazis', 'negre', 'negro', 'nique', 'niquer', 'ntm', 'paki', 'pd',
  'pede', 'penis', 'porno', 'pussy', 'pute', 'putes', 'rapist', 'shit', 'slut', 'suce',
  'tapette', 'terroriste', 'viol', 'violer', 'whore',
];
