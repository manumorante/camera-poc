/** A real reading of a simulated board, to work on the interface without a photo or the AI. One exercise is marked as doubtful. */
export const DEMO_WORKOUT = {
  title: 'Clase de ejemplo',
  blocks: [
    {
      part: 'Calentamiento',
      instructions: '',
      exercises: [
        {
          name: 'Remo',
          nameEn: 'Rowing Machine',
          original: "5' ROW",
          sets: '',
          reps: "5'",
          load: '',
          uncertain: false,
        },
        {
          name: 'Movilidad de cadera',
          nameEn: 'Hip Mobility',
          original: 'MOVILIDAD CADERA',
          sets: '',
          reps: '',
          load: '',
          uncertain: false,
        },
      ],
    },
    {
      part: 'Fuerza',
      instructions: '',
      exercises: [
        {
          name: 'Sentadilla trasera',
          nameEn: 'Back Squat',
          original: 'BACK SQUAT 5X5 @75%',
          sets: '5',
          reps: '5',
          load: '75%',
          uncertain: false,
        },
        {
          name: 'Press militar',
          nameEn: 'Military Press',
          original: 'PRESS MIL. 4X8 40KG',
          sets: '4',
          reps: '8',
          load: '40 kg',
          uncertain: true,
        },
        {
          name: 'Dominadas',
          nameEn: 'Pull up',
          original: 'DOMINADAS 4X6',
          sets: '4',
          reps: '6',
          load: '',
          uncertain: false,
        },
      ],
    },
    {
      part: 'Cardio',
      instructions: "AMRAP 15'",
      exercises: [
        {
          name: 'Balanceo con kettlebell',
          nameEn: 'Kettlebell Swing',
          original: '10 KB SWINGS 24KG',
          sets: '',
          reps: '10',
          load: '24 kg',
          uncertain: false,
        },
        {
          name: 'Wall ball',
          nameEn: 'Wall Ball',
          original: '12 WALL BALLS',
          sets: '',
          reps: '12',
          load: '',
          uncertain: false,
        },
        { name: 'Carrera', nameEn: 'Run', original: '200M RUN', sets: '', reps: '200 m', load: '', uncertain: false },
        { name: 'Burpees', nameEn: 'Burpee', original: '8 BURPEES', sets: '', reps: '8', load: '', uncertain: false },
      ],
    },
  ],
};
