/**
 * Built-in library (PRD 4.4). Every author died more than 70 years ago: the texts are in the
 * public domain, original French wording, with the work they come from. Ids are stable: never
 * reuse or renumber one, favourites point at them. Add new quotes at the end.
 */
export const CORE_QUOTES: { id: string; text: string; author: string; source: string }[] = [
  {
    id: 'core-001',
    text: 'Le cœur a ses raisons que la raison ne connaît point.',
    author: 'Blaise Pascal',
    source: 'Pensées',
  },
  {
    id: 'core-002',
    text: 'Nous ne vivons jamais, mais nous espérons de vivre.',
    author: 'Blaise Pascal',
    source: 'Pensées',
  },
  { id: 'core-003', text: 'Il faut cultiver notre jardin.', author: 'Voltaire', source: 'Candide' },
  {
    id: 'core-004',
    text: 'Le travail éloigne de nous trois grands maux : l’ennui, le vice et le besoin.',
    author: 'Voltaire',
    source: 'Candide',
  },
  {
    id: 'core-005',
    text: 'Rien ne sert de courir ; il faut partir à point.',
    author: 'Jean de La Fontaine',
    source: 'Le Lièvre et la Tortue',
  },
  {
    id: 'core-006',
    text: 'On a souvent besoin d’un plus petit que soi.',
    author: 'Jean de La Fontaine',
    source: 'Le Lion et le Rat',
  },
  {
    id: 'core-007',
    text: 'Patience et longueur de temps font plus que force ni que rage.',
    author: 'Jean de La Fontaine',
    source: 'Le Lion et le Rat',
  },
  {
    id: 'core-008',
    text: 'Travaillez, prenez de la peine : c’est le fonds qui manque le moins.',
    author: 'Jean de La Fontaine',
    source: 'Le Laboureur et ses Enfants',
  },
  {
    id: 'core-009',
    text: 'Quand je danse, je danse ; quand je dors, je dors.',
    author: 'Michel de Montaigne',
    source: 'Essais, III, 13',
  },
  {
    id: 'core-010',
    text: 'Mon métier et mon art, c’est vivre.',
    author: 'Michel de Montaigne',
    source: 'Essais, II, 6',
  },
  {
    id: 'core-011',
    text: 'Je ne peins pas l’être, je peins le passage.',
    author: 'Michel de Montaigne',
    source: 'Essais, III, 2',
  },
  {
    id: 'core-012',
    text: 'Ô temps, suspends ton vol !',
    author: 'Alphonse de Lamartine',
    source: 'Le Lac',
  },
  {
    id: 'core-013',
    text: 'Vivez, si m’en croyez, n’attendez à demain : cueillez dès aujourd’hui les roses de la vie.',
    author: 'Pierre de Ronsard',
    source: 'Sonnets pour Hélène',
  },
  {
    id: 'core-014',
    text: 'Heureux qui, comme Ulysse, a fait un beau voyage.',
    author: 'Joachim du Bellay',
    source: 'Les Regrets',
  },
  {
    id: 'core-015',
    text: 'Hâtez-vous lentement, et sans perdre courage.',
    author: 'Nicolas Boileau',
    source: 'L’Art poétique',
  },
  {
    id: 'core-016',
    text: 'Il faut rire avant que d’être heureux, de peur de mourir sans avoir ri.',
    author: 'Jean de La Bruyère',
    source: 'Les Caractères',
  },
  {
    id: 'core-017',
    text: 'Les grandes pensées viennent du cœur.',
    author: 'Vauvenargues',
    source: 'Réflexions et maximes',
  },
  {
    id: 'core-018',
    text: 'La félicité est dans le goût, et non pas dans les choses.',
    author: 'François de La Rochefoucauld',
    source: 'Maximes',
  },
  {
    id: 'core-019',
    text: 'L’homme qui a le plus vécu n’est pas celui qui a compté le plus d’années, mais celui qui a le plus senti la vie.',
    author: 'Jean-Jacques Rousseau',
    source: 'Émile',
  },
  {
    id: 'core-020',
    text: 'Il faut manger pour vivre, et non pas vivre pour manger.',
    author: 'Molière',
    source: 'L’Avare',
  },
  {
    id: 'core-021',
    text: 'Ceux qui vivent, ce sont ceux qui luttent.',
    author: 'Victor Hugo',
    source: 'Les Châtiments',
  },
  {
    id: 'core-022',
    text: 'La mélancolie, c’est le bonheur d’être triste.',
    author: 'Victor Hugo',
    source: 'Les Travailleurs de la mer',
  },
  {
    id: 'core-023',
    text: 'Aimer ou avoir aimé, cela suffit. Ne demandez rien ensuite.',
    author: 'Victor Hugo',
    source: 'Les Misérables',
  },
  {
    id: 'core-024',
    text: 'Il faut être toujours ivre. De vin, de poésie ou de vertu, à votre guise.',
    author: 'Charles Baudelaire',
    source: 'Le Spleen de Paris',
  },
  {
    id: 'core-025',
    text: 'La beauté n’est que la promesse du bonheur.',
    author: 'Stendhal',
    source: 'De l’amour',
  },
  {
    id: 'core-026',
    text: 'Le pessimisme est d’humeur ; l’optimisme est de volonté.',
    author: 'Alain',
    source: 'Propos sur le bonheur',
  },
  {
    id: 'core-027',
    text: 'Il faut vouloir être heureux et y mettre du sien.',
    author: 'Alain',
    source: 'Propos sur le bonheur',
  },
  {
    id: 'core-028',
    text: 'Il est grand temps de rallumer les étoiles.',
    author: 'Guillaume Apollinaire',
    source: 'Les Mamelles de Tirésias',
  },
  {
    id: 'core-029',
    text: 'Le mieux est l’ennemi du bien.',
    author: 'Voltaire',
    source: 'La Bégueule',
  },
  {
    id: 'core-030',
    text: 'Rire est le propre de l’homme.',
    author: 'François Rabelais',
    source: 'Gargantua',
  },
];
