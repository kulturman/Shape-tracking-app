export type SeedExercise = { name: string; category: string }

export const EXERCISE_CATEGORIES = [
  'Poitrine',
  'Dos',
  'Épaules',
  'Bras',
  'Jambes',
  'Tronc',
] as const

export const EXERCISE_SEED: SeedExercise[] = [
  // Poitrine
  { name: 'Développé couché', category: 'Poitrine' },
  { name: 'Développé incliné haltères', category: 'Poitrine' },
  { name: 'Pec deck', category: 'Poitrine' },
  { name: 'Écarté couché haltères', category: 'Poitrine' },
  { name: 'Dips poitrine', category: 'Poitrine' },

  // Dos
  { name: 'Tirage vertical', category: 'Dos' },
  { name: 'Tractions assistées', category: 'Dos' },
  { name: 'Rowing haltère unilatéral', category: 'Dos' },
  { name: 'Rowing barre', category: 'Dos' },
  { name: 'Tirage poulie haute prise neutre', category: 'Dos' },
  { name: 'Tirage horizontal poulie', category: 'Dos' },
  { name: 'Pull-over haltère', category: 'Dos' },

  // Épaules
  { name: 'Développé militaire barre', category: 'Épaules' },
  { name: 'Développé épaules haltères', category: 'Épaules' },
  { name: 'Élévations latérales', category: 'Épaules' },
  { name: 'Face pull', category: 'Épaules' },
  { name: 'Élévations frontales', category: 'Épaules' },

  // Bras
  { name: 'Curl barre', category: 'Bras' },
  { name: 'Curl marteau', category: 'Bras' },
  { name: 'Curl incliné haltères', category: 'Bras' },
  { name: 'Extension triceps poulie', category: 'Bras' },
  { name: 'Pushdown triceps', category: 'Bras' },
  { name: 'Dips triceps', category: 'Bras' },

  // Jambes
  { name: 'Squat', category: 'Jambes' },
  { name: 'Presse à cuisses', category: 'Jambes' },
  { name: 'Leg press', category: 'Jambes' },
  { name: 'Soulevé de terre roumain', category: 'Jambes' },
  { name: 'SDT jambes tendues', category: 'Jambes' },
  { name: 'Fentes avant haltères', category: 'Jambes' },
  { name: 'Bulgarian split squat', category: 'Jambes' },
  { name: 'Leg curl', category: 'Jambes' },
  { name: 'Leg extension', category: 'Jambes' },
  { name: 'Hip thrust', category: 'Jambes' },
  { name: 'Hip thrust unilatéral', category: 'Jambes' },
  { name: 'Mollets debout', category: 'Jambes' },

  // Tronc
  { name: 'Gainage planche', category: 'Tronc' },
  { name: 'Crunch inversé', category: 'Tronc' },
  { name: 'Relevés de genoux suspendu', category: 'Tronc' },
  { name: 'Roue abdominale', category: 'Tronc' },
]
