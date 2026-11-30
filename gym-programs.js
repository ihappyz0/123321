/* ==========================================================================
   GymMind · gym-programs.js
   Готовые программы (PPL / Upper-Lower / Full Body / 5x5), конструктор своих
   программ, ротация A→B→C, автопрогрессия, замены упражнений, база мышц.
   Зависит только от глобального GymMind (window.GM), который создаёт index.html.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  /* ---------- 19 групп мышц ---------- */
  var MUSCLES = [
    { id: 'chest',      name: 'Грудь',            short: 'Грудь',      target: [10, 20] },
    { id: 'upperback',  name: 'Верх спины',       short: 'Верх спины', target: [10, 20] },
    { id: 'lats',       name: 'Широчайшие',       short: 'Широчайшие', target: [10, 20] },
    { id: 'lowerback',  name: 'Поясница',         short: 'Поясница',   target: [4, 12] },
    { id: 'traps',      name: 'Трапеции',         short: 'Трапеции',   target: [4, 12] },
    { id: 'frontdelt',  name: 'Передние дельты',  short: 'Перед. дельты', target: [6, 16] },
    { id: 'middelt',    name: 'Средние дельты',   short: 'Сред. дельты',  target: [6, 16] },
    { id: 'reardelt',   name: 'Задние дельты',    short: 'Задн. дельты',  target: [6, 16] },
    { id: 'biceps',     name: 'Бицепсы',          short: 'Бицепсы',    target: [6, 16] },
    { id: 'triceps',    name: 'Трицепсы',         short: 'Трицепсы',   target: [6, 16] },
    { id: 'forearms',   name: 'Предплечья',       short: 'Предплечья', target: [2, 10] },
    { id: 'abs',        name: 'Пресс',            short: 'Пресс',      target: [6, 16] },
    { id: 'obliques',   name: 'Косые',            short: 'Косые',      target: [2, 10] },
    { id: 'quads',      name: 'Квадрицепсы',      short: 'Квадрицепсы', target: [8, 20] },
    { id: 'hams',       name: 'Бицепсы бедра',    short: 'Биц. бедра', target: [6, 16] },
    { id: 'glutes',     name: 'Ягодицы',          short: 'Ягодицы',    target: [6, 16] },
    { id: 'adductors',  name: 'Приводящие',       short: 'Приводящие', target: [2, 10] },
    { id: 'calves',     name: 'Икры',             short: 'Икры',       target: [4, 14] },
    { id: 'cardio',     name: 'Кардио',           short: 'Кардио',     target: [0, 0] }
  ];
  var MUSCLE_BY_ID = {};
  MUSCLES.forEach(function (m) { MUSCLE_BY_ID[m.id] = m; });

  /* ---------- Каталог упражнений ----------
     m: целевые мышцы, eq: оборудование, type: 'barbell'|'dumbbell'|'machine'|'cable'|'body'|'cardio'
     alt: id равноценных замен (по тем же мышцам) */
  var EXERCISES = [
    /* Грудь */
    { id: 'bench', name: 'Жим штанги лёжа', m: ['chest', 'triceps', 'frontdelt'], eq: 'Штанга', type: 'barbell', alt: ['db_bench', 'incline_bench', 'chest_press', 'pushup'] },
    { id: 'incline_bench', name: 'Жим штанги на наклонной', m: ['chest', 'frontdelt', 'triceps'], eq: 'Штанга', type: 'barbell', alt: ['incline_db', 'bench', 'chest_press'] },
    { id: 'db_bench', name: 'Жим гантелей лёжа', m: ['chest', 'triceps', 'frontdelt'], eq: 'Гантели', type: 'dumbbell', alt: ['bench', 'incline_db', 'chest_press'] },
    { id: 'incline_db', name: 'Жим гантелей на наклонной', m: ['chest', 'frontdelt'], eq: 'Гантели', type: 'dumbbell', alt: ['incline_bench', 'db_bench'] },
    { id: 'chest_press', name: 'Жим в тренажёре «Хаммер»', m: ['chest', 'triceps'], eq: 'Тренажёр', type: 'machine', alt: ['bench', 'db_bench'] },
    { id: 'cable_fly', name: 'Сведения в кроссовере', m: ['chest'], eq: 'Кроссовер', type: 'cable', alt: ['pec_deck', 'db_fly'] },
    { id: 'pec_deck', name: 'Сведения в тренажёре (пек-дек)', m: ['chest'], eq: 'Тренажёр', type: 'machine', alt: ['cable_fly', 'db_fly'] },
    { id: 'db_fly', name: 'Разведения гантелей лёжа', m: ['chest'], eq: 'Гантели', type: 'dumbbell', alt: ['cable_fly', 'pec_deck'] },
    { id: 'pushup', name: 'Отжимания от пола', m: ['chest', 'triceps', 'abs'], eq: 'Свой вес', type: 'body', alt: ['dips', 'bench'] },
    { id: 'dips', name: 'Отжимания на брусьях', m: ['chest', 'triceps'], eq: 'Свой вес', type: 'body', alt: ['pushup', 'close_grip'] },

    /* Спина */
    { id: 'deadlift', name: 'Становая тяга', m: ['lowerback', 'hams', 'glutes', 'upperback', 'traps'], eq: 'Штанга', type: 'barbell', alt: ['rdl', 'rack_pull', 'sumo_deadlift'] },
    { id: 'rdl', name: 'Румынская тяга', m: ['hams', 'glutes', 'lowerback'], eq: 'Штанга', type: 'barbell', alt: ['deadlift', 'good_morning', 'leg_curl'] },
    { id: 'sumo_deadlift', name: 'Становая тяга сумо', m: ['glutes', 'quads', 'lowerback'], eq: 'Штанга', type: 'barbell', alt: ['deadlift', 'rdl'] },
    { id: 'rack_pull', name: 'Тяга с плинтов', m: ['upperback', 'lowerback', 'traps'], eq: 'Штанга', type: 'barbell', alt: ['deadlift', 'barbell_row'] },
    { id: 'pullup', name: 'Подтягивания', m: ['lats', 'upperback', 'biceps'], eq: 'Свой вес', type: 'body', alt: ['lat_pulldown', 'chinup', 'assisted_pullup'] },
    { id: 'chinup', name: 'Подтягивания обратным хватом', m: ['lats', 'biceps'], eq: 'Свой вес', type: 'body', alt: ['pullup', 'lat_pulldown'] },
    { id: 'assisted_pullup', name: 'Подтягивания в гравитроне', m: ['lats', 'upperback'], eq: 'Тренажёр', type: 'machine', alt: ['pullup', 'lat_pulldown'] },
    { id: 'lat_pulldown', name: 'Тяга верхнего блока', m: ['lats', 'upperback', 'biceps'], eq: 'Блок', type: 'cable', alt: ['pullup', 'straight_arm'] },
    { id: 'barbell_row', name: 'Тяга штанги в наклоне', m: ['upperback', 'lats', 'biceps'], eq: 'Штанга', type: 'barbell', alt: ['db_row', 'cable_row', 'tbar_row'] },
    { id: 'db_row', name: 'Тяга гантели в наклоне', m: ['lats', 'upperback', 'biceps'], eq: 'Гантели', type: 'dumbbell', alt: ['barbell_row', 'cable_row'] },
    { id: 'cable_row', name: 'Тяга нижнего блока', m: ['upperback', 'lats'], eq: 'Блок', type: 'cable', alt: ['barbell_row', 'db_row'] },
    { id: 'tbar_row', name: 'Тяга Т-грифа', m: ['upperback', 'lats'], eq: 'Штанга', type: 'barbell', alt: ['barbell_row', 'cable_row'] },
    { id: 'straight_arm', name: 'Пуловер на блоке', m: ['lats'], eq: 'Блок', type: 'cable', alt: ['lat_pulldown'] },
    { id: 'shrug', name: 'Шраги со штангой', m: ['traps'], eq: 'Штанга', type: 'barbell', alt: ['db_shrug'] },
    { id: 'db_shrug', name: 'Шраги с гантелями', m: ['traps'], eq: 'Гантели', type: 'dumbbell', alt: ['shrug'] },
    { id: 'hyperext', name: 'Гиперэкстензия', m: ['lowerback', 'glutes', 'hams'], eq: 'Тренажёр', type: 'machine', alt: ['good_morning', 'rdl'] },
    { id: 'good_morning', name: 'Наклоны со штангой', m: ['lowerback', 'hams'], eq: 'Штанга', type: 'barbell', alt: ['hyperext', 'rdl'] },

    /* Плечи */
    { id: 'ohp', name: 'Жим штанги стоя', m: ['frontdelt', 'triceps', 'middelt'], eq: 'Штанга', type: 'barbell', alt: ['db_ohp', 'machine_press', 'arnold'] },
    { id: 'db_ohp', name: 'Жим гантелей сидя', m: ['frontdelt', 'triceps'], eq: 'Гантели', type: 'dumbbell', alt: ['ohp', 'machine_press'] },
    { id: 'machine_press', name: 'Жим в тренажёре на плечи', m: ['frontdelt', 'triceps'], eq: 'Тренажёр', type: 'machine', alt: ['ohp', 'db_ohp'] },
    { id: 'arnold', name: 'Жим Арнольда', m: ['frontdelt', 'middelt'], eq: 'Гантели', type: 'dumbbell', alt: ['db_ohp', 'lateral'] },
    { id: 'lateral', name: 'Махи гантелями в стороны', m: ['middelt'], eq: 'Гантели', type: 'dumbbell', alt: ['cable_lateral', 'machine_lateral'] },
    { id: 'cable_lateral', name: 'Махи на блоке', m: ['middelt'], eq: 'Блок', type: 'cable', alt: ['lateral', 'machine_lateral'] },
    { id: 'machine_lateral', name: 'Махи в тренажёре', m: ['middelt'], eq: 'Тренажёр', type: 'machine', alt: ['lateral', 'cable_lateral'] },
    { id: 'rear_fly', name: 'Разведения в наклоне', m: ['reardelt', 'upperback'], eq: 'Гантели', type: 'dumbbell', alt: ['face_pull', 'reverse_pec_deck'] },
    { id: 'face_pull', name: 'Тяга к лицу на блоке', m: ['reardelt', 'traps', 'upperback'], eq: 'Блок', type: 'cable', alt: ['rear_fly', 'reverse_pec_deck'] },
    { id: 'reverse_pec_deck', name: 'Обратная пек-дек', m: ['reardelt'], eq: 'Тренажёр', type: 'machine', alt: ['rear_fly', 'face_pull'] },

    /* Руки */
    { id: 'barbell_curl', name: 'Подъём штанги на бицепс', m: ['biceps', 'forearms'], eq: 'Штанга', type: 'barbell', alt: ['db_curl', 'cable_curl', 'hammer_curl'] },
    { id: 'db_curl', name: 'Подъём гантелей на бицепс', m: ['biceps'], eq: 'Гантели', type: 'dumbbell', alt: ['barbell_curl', 'cable_curl'] },
    { id: 'hammer_curl', name: 'Молотковые сгибания', m: ['biceps', 'forearms'], eq: 'Гантели', type: 'dumbbell', alt: ['db_curl', 'barbell_curl'] },
    { id: 'cable_curl', name: 'Сгибания на нижнем блоке', m: ['biceps'], eq: 'Блок', type: 'cable', alt: ['barbell_curl', 'db_curl'] },
    { id: 'preacher', name: 'Сгибания на скамье Скотта', m: ['biceps'], eq: 'Штанга', type: 'barbell', alt: ['db_curl', 'cable_curl'] },
    { id: 'close_grip', name: 'Жим узким хватом', m: ['triceps', 'chest'], eq: 'Штанга', type: 'barbell', alt: ['pushdown', 'skullcrusher', 'dips'] },
    { id: 'pushdown', name: 'Разгибания на блоке', m: ['triceps'], eq: 'Блок', type: 'cable', alt: ['close_grip', 'skullcrusher', 'overhead_ext'] },
    { id: 'skullcrusher', name: 'Французский жим лёжа', m: ['triceps'], eq: 'Штанга', type: 'barbell', alt: ['pushdown', 'overhead_ext'] },
    { id: 'overhead_ext', name: 'Разгибания из-за головы', m: ['triceps'], eq: 'Гантели', type: 'dumbbell', alt: ['pushdown', 'skullcrusher'] },
    { id: 'wrist_curl', name: 'Сгибания запястий', m: ['forearms'], eq: 'Гантели', type: 'dumbbell', alt: ['hammer_curl'] },

    /* Ноги */
    { id: 'squat', name: 'Приседания со штангой', m: ['quads', 'glutes', 'abs'], eq: 'Штанга', type: 'barbell', alt: ['front_squat', 'hack_squat', 'leg_press', 'goblet'] },
    { id: 'front_squat', name: 'Фронтальные приседания', m: ['quads', 'abs'], eq: 'Штанга', type: 'barbell', alt: ['squat', 'hack_squat'] },
    { id: 'hack_squat', name: 'Гакк-приседания', m: ['quads'], eq: 'Тренажёр', type: 'machine', alt: ['squat', 'leg_press'] },
    { id: 'leg_press', name: 'Жим ногами', m: ['quads', 'glutes'], eq: 'Тренажёр', type: 'machine', alt: ['squat', 'hack_squat'] },
    { id: 'goblet', name: 'Гоблет-приседания', m: ['quads', 'glutes'], eq: 'Гантели', type: 'dumbbell', alt: ['squat', 'leg_press'] },
    { id: 'lunge', name: 'Выпады с гантелями', m: ['quads', 'glutes', 'hams'], eq: 'Гантели', type: 'dumbbell', alt: ['split_squat', 'leg_press'] },
    { id: 'split_squat', name: 'Болгарские выпады', m: ['quads', 'glutes'], eq: 'Гантели', type: 'dumbbell', alt: ['lunge', 'leg_press'] },
    { id: 'leg_ext', name: 'Разгибания ног в тренажёре', m: ['quads'], eq: 'Тренажёр', type: 'machine', alt: ['hack_squat', 'leg_press'] },
    { id: 'leg_curl', name: 'Сгибания ног лёжа', m: ['hams'], eq: 'Тренажёр', type: 'machine', alt: ['rdl', 'good_morning'] },
    { id: 'hip_thrust', name: 'Ягодичный мост со штангой', m: ['glutes', 'hams'], eq: 'Штанга', type: 'barbell', alt: ['glute_bridge', 'rdl'] },
    { id: 'glute_bridge', name: 'Ягодичный мостик', m: ['glutes'], eq: 'Свой вес', type: 'body', alt: ['hip_thrust'] },
    { id: 'adductor', name: 'Сведения ног в тренажёре', m: ['adductors'], eq: 'Тренажёр', type: 'machine', alt: ['lunge'] },
    { id: 'calf_raise', name: 'Подъёмы на носки стоя', m: ['calves'], eq: 'Тренажёр', type: 'machine', alt: ['calf_seated'] },
    { id: 'calf_seated', name: 'Подъёмы на носки сидя', m: ['calves'], eq: 'Тренажёр', type: 'machine', alt: ['calf_raise'] },

    /* Пресс и кор */
    { id: 'plank', name: 'Планка', m: ['abs', 'obliques'], eq: 'Свой вес', type: 'body', time: true, alt: ['side_plank', 'ab_wheel'] },
    { id: 'side_plank', name: 'Боковая планка', m: ['obliques', 'abs'], eq: 'Свой вес', type: 'body', time: true, alt: ['plank'] },
    { id: 'crunch', name: 'Скручивания', m: ['abs'], eq: 'Свой вес', type: 'body', alt: ['cable_crunch', 'leg_raise'] },
    { id: 'cable_crunch', name: 'Скручивания на блоке', m: ['abs'], eq: 'Блок', type: 'cable', alt: ['crunch', 'leg_raise'] },
    { id: 'leg_raise', name: 'Подъёмы ног в висе', m: ['abs'], eq: 'Свой вес', type: 'body', alt: ['crunch', 'cable_crunch'] },
    { id: 'ab_wheel', name: 'Ролик для пресса', m: ['abs', 'obliques'], eq: 'Свой вес', type: 'body', alt: ['plank', 'crunch'] },
    { id: 'russian_twist', name: 'Русские скручивания', m: ['obliques', 'abs'], eq: 'Свой вес', type: 'body', alt: ['side_plank', 'cable_crunch'] },

    /* Кардио */
    { id: 'treadmill', name: 'Бег на дорожке', m: ['cardio', 'quads', 'calves'], eq: 'Кардио', type: 'cardio', time: true, alt: ['bike', 'rower'] },
    { id: 'bike', name: 'Велотренажёр', m: ['cardio', 'quads'], eq: 'Кардио', type: 'cardio', time: true, alt: ['treadmill', 'rower'] },
    { id: 'rower', name: 'Гребной тренажёр', m: ['cardio', 'upperback', 'lats'], eq: 'Кардио', type: 'cardio', time: true, alt: ['treadmill', 'bike'] },
    { id: 'jump_rope', name: 'Скакалка', m: ['cardio', 'calves'], eq: 'Свой вес', type: 'cardio', time: true, alt: ['treadmill'] }
  ];

  var EX_BY_ID = {};
  EXERCISES.forEach(function (e) { EX_BY_ID[e.id] = e; });

  function getExercise(id) { return EX_BY_ID[id] || null; }
  function exName(id) { var e = EX_BY_ID[id]; return e ? e.name : String(id || 'Упражнение'); }
  function muscleName(id) { var m = MUSCLE_BY_ID[id]; return m ? m.name : id; }

  /* ---------- Готовые программы ----------
     days: массив тренировочных дней; rotation: true → A→B→C без привязки к дню недели
     exercises: [{ id, sets, reps, rest, type? }] */
  var PROGRAMS = [
    {
      id: 'ppl',
      name: 'Push / Pull / Legs',
      short: 'PPL',
      level: 'Средний',
      perWeek: 6,
      rotation: true,
      desc: 'Классический сплит на 3 типа движений. Идеален для 3–6 тренировок в неделю.',
      days: [
        {
          key: 'A', name: 'Push · Жимовые', focus: ['chest', 'frontdelt', 'triceps'], minutes: 65,
          exercises: [
            { id: 'bench', sets: 4, reps: '6-8', rest: 150 },
            { id: 'incline_db', sets: 3, reps: '8-10', rest: 120 },
            { id: 'ohp', sets: 3, reps: '6-8', rest: 120 },
            { id: 'lateral', sets: 3, reps: '12-15', rest: 60 },
            { id: 'pushdown', sets: 3, reps: '10-12', rest: 60 },
            { id: 'overhead_ext', sets: 2, reps: '12-15', rest: 60 }
          ]
        },
        {
          key: 'B', name: 'Pull · Тяговые', focus: ['lats', 'upperback', 'biceps'], minutes: 65,
          exercises: [
            { id: 'pullup', sets: 4, reps: '6-10', rest: 150 },
            { id: 'barbell_row', sets: 4, reps: '6-8', rest: 150 },
            { id: 'cable_row', sets: 3, reps: '10-12', rest: 90 },
            { id: 'face_pull', sets: 3, reps: '15-20', rest: 60 },
            { id: 'barbell_curl', sets: 3, reps: '8-12', rest: 60 },
            { id: 'hammer_curl', sets: 2, reps: '12-15', rest: 60 }
          ]
        },
        {
          key: 'C', name: 'Legs · Ноги', focus: ['quads', 'hams', 'glutes'], minutes: 70,
          exercises: [
            { id: 'squat', sets: 4, reps: '5-8', rest: 180 },
            { id: 'rdl', sets: 3, reps: '8-10', rest: 150 },
            { id: 'leg_press', sets: 3, reps: '10-12', rest: 120 },
            { id: 'leg_curl', sets: 3, reps: '10-15', rest: 60 },
            { id: 'calf_raise', sets: 4, reps: '12-15', rest: 60 },
            { id: 'plank', sets: 3, reps: '45с', rest: 60, type: 'time' }
          ]
        }
      ]
    },
    {
      id: 'upper_lower',
      name: 'Upper / Lower',
      short: 'U/L',
      level: 'Средний',
      perWeek: 4,
      rotation: true,
      desc: 'Верх и низ тела поочерёдно. Хороший баланс объёма и восстановления.',
      days: [
        {
          key: 'A', name: 'Upper · Верх тела', focus: ['chest', 'lats', 'frontdelt'], minutes: 60,
          exercises: [
            { id: 'bench', sets: 4, reps: '6-8', rest: 150 },
            { id: 'barbell_row', sets: 4, reps: '6-8', rest: 150 },
            { id: 'db_ohp', sets: 3, reps: '8-10', rest: 90 },
            { id: 'lat_pulldown', sets: 3, reps: '10-12', rest: 90 },
            { id: 'barbell_curl', sets: 2, reps: '10-12', rest: 60 },
            { id: 'pushdown', sets: 2, reps: '10-12', rest: 60 }
          ]
        },
        {
          key: 'B', name: 'Lower · Низ тела', focus: ['quads', 'hams', 'glutes'], minutes: 60,
          exercises: [
            { id: 'squat', sets: 4, reps: '5-8', rest: 180 },
            { id: 'rdl', sets: 3, reps: '8-10', rest: 150 },
            { id: 'lunge', sets: 3, reps: '10-12', rest: 90 },
            { id: 'leg_curl', sets: 3, reps: '12-15', rest: 60 },
            { id: 'calf_raise', sets: 4, reps: '12-15', rest: 60 },
            { id: 'crunch', sets: 3, reps: '15-20', rest: 45 }
          ]
        }
      ]
    },
    {
      id: 'fullbody',
      name: 'Full Body · 3 дня',
      short: 'FB',
      level: 'Новичок',
      perWeek: 3,
      rotation: false,
      desc: 'Всё тело три раза в неделю. Лучший старт для первых месяцев в зале.',
      days: [
        {
          key: 'A', name: 'Full Body A', focus: ['quads', 'chest', 'lats'], minutes: 55,
          exercises: [
            { id: 'squat', sets: 3, reps: '8-10', rest: 150 },
            { id: 'bench', sets: 3, reps: '8-10', rest: 120 },
            { id: 'barbell_row', sets: 3, reps: '8-10', rest: 120 },
            { id: 'lateral', sets: 2, reps: '12-15', rest: 60 },
            { id: 'plank', sets: 3, reps: '40с', rest: 45, type: 'time' }
          ]
        },
        {
          key: 'B', name: 'Full Body B', focus: ['hams', 'upperback', 'frontdelt'], minutes: 55,
          exercises: [
            { id: 'deadlift', sets: 3, reps: '5-6', rest: 180 },
            { id: 'db_ohp', sets: 3, reps: '8-10', rest: 90 },
            { id: 'lat_pulldown', sets: 3, reps: '10-12', rest: 90 },
            { id: 'leg_press', sets: 3, reps: '10-12', rest: 90 },
            { id: 'crunch', sets: 3, reps: '15-20', rest: 45 }
          ]
        },
        {
          key: 'C', name: 'Full Body C', focus: ['glutes', 'chest', 'lats'], minutes: 55,
          exercises: [
            { id: 'goblet', sets: 3, reps: '10-12', rest: 120 },
            { id: 'incline_db', sets: 3, reps: '8-12', rest: 90 },
            { id: 'db_row', sets: 3, reps: '10-12', rest: 90 },
            { id: 'leg_curl', sets: 3, reps: '12-15', rest: 60 },
            { id: 'hammer_curl', sets: 2, reps: '12-15', rest: 60 }
          ]
        }
      ]
    },
    {
      id: 'stronglifts',
      name: 'StrongLifts 5×5',
      short: '5×5',
      level: 'Новичок',
      perWeek: 3,
      rotation: true,
      desc: 'Две тренировки A/B по 3 базовых движения, 5 подходов по 5 повторов. Линейный рост веса.',
      days: [
        {
          key: 'A', name: 'Тренировка A', focus: ['quads', 'chest', 'lowerback'], minutes: 50,
          exercises: [
            { id: 'squat', sets: 5, reps: '5', rest: 180, progression: 'linear' },
            { id: 'bench', sets: 5, reps: '5', rest: 180, progression: 'linear' },
            { id: 'barbell_row', sets: 5, reps: '5', rest: 180, progression: 'linear' }
          ]
        },
        {
          key: 'B', name: 'Тренировка B', focus: ['quads', 'frontdelt', 'lowerback'], minutes: 50,
          exercises: [
            { id: 'squat', sets: 5, reps: '5', rest: 180, progression: 'linear' },
            { id: 'ohp', sets: 5, reps: '5', rest: 180, progression: 'linear' },
            { id: 'deadlift', sets: 1, reps: '5', rest: 240, progression: 'linear' }
          ]
        }
      ]
    }
  ];

  function getProgram(id) {
    for (var i = 0; i < PROGRAMS.length; i++) if (PROGRAMS[i].id === id) return PROGRAMS[i];
    return null;
  }

  /* ---------- Замены упражнений ---------- */
  function alternatives(exId, limit) {
    var ex = EX_BY_ID[exId];
    if (!ex) return [];
    var out = [];
    (ex.alt || []).forEach(function (id) {
      if (EX_BY_ID[id] && out.indexOf(id) < 0) out.push(id);
    });
    /* добиваем упражнениями с совпадающими мышцами */
    if (out.length < (limit || 5)) {
      EXERCISES.forEach(function (cand) {
        if (out.length >= (limit || 5)) return;
        if (cand.id === exId || out.indexOf(cand.id) >= 0) return;
        var shared = cand.m.filter(function (m) { return ex.m.indexOf(m) >= 0; }).length;
        if (shared >= Math.max(1, Math.ceil(ex.m.length / 2))) out.push(cand.id);
      });
    }
    return out.slice(0, limit || 5);
  }

  /* ---------- Автопрогрессия ---------- */
  var PROGRESSION_MODES = [
    { id: 'linear', name: 'Линейная +2.5 кг', desc: 'Каждую тренировку добавляем 2.5 кг, пока не упрёмся в потолок повторов.' },
    { id: 'double', name: 'Двойная прогрессия', desc: 'Сначала растут повторы до верхней границы, затем вес +2.5 кг и повторы снова вниз.' },
    { id: 'greyskull', name: 'Greyskull (AMRAP)', desc: 'Последний подход — максимум повторов. 5+ повторов → +2.5 кг, меньше → −10%.' }
  ];

  /**
   * Подсказывает следующий рабочий вес.
   * @param {number} lastWeight — последний рабочий вес
   * @param {number} lastReps — лучшие повторы в последнем подходе
   * @param {string} mode — linear | double | greyskull
   * @param {string} repsRange — '6-8' | '5' | '10-12'
   */
  function nextTarget(lastWeight, lastReps, mode, repsRange) {
    var w = Number(lastWeight) || 0;
    var r = Number(lastReps) || 0;
    if (!w) return { weight: 0, reps: repsRange || '8-12', hint: 'Первый раз — подбери комфортный вес.' };
    var range = String(repsRange || '8-12').split('-');
    var lo = parseInt(range[0], 10) || 8;
    var hi = parseInt(range[1] || range[0], 10) || lo;
    var step = w >= 60 ? 5 : 2.5;

    if (mode === 'double') {
      if (r >= hi) return { weight: round2(w + step), reps: lo + '-' + hi, hint: 'Верх диапазона взят → +' + step + ' кг, повторы с ' + lo + '.' };
      return { weight: w, reps: lo + '-' + hi, hint: 'Держим вес, добираем повторы до ' + hi + '.' };
    }
    if (mode === 'greyskull') {
      if (r >= 5) return { weight: round2(w + step), reps: '5+', hint: '5+ повторов → +' + step + ' кг.' };
      return { weight: round2(w * 0.9), reps: '5+', hint: 'Меньше 5 повторов → −10% и работаем заново.' };
    }
    /* linear */
    if (r >= lo) return { weight: round2(w + step), reps: repsRange, hint: 'План выполнен → +' + step + ' кг.' };
    return { weight: w, reps: repsRange, hint: 'Повтори вес: повторов пока меньше плана.' };
  }

  function round2(n) { return Math.round(n * 2) / 2; }

  /* ---------- Расчётный 1RM (Эпли) ---------- */
  function epley(weight, reps) {
    var w = Number(weight) || 0, r = Number(reps) || 0;
    if (!w || !r) return 0;
    if (r === 1) return w;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }

  /* ---------- Уровни силы (кратно весу тела) ---------- */
  var STRENGTH_STANDARDS = {
    bench:      { name: 'Жим лёжа',       m: [0.5, 0.75, 1.0, 1.5], f: [0.25, 0.5, 0.75, 1.0] },
    squat:      { name: 'Приседания',     m: [0.75, 1.0, 1.5, 2.0], f: [0.5, 0.75, 1.0, 1.5] },
    deadlift:   { name: 'Становая тяга',  m: [1.0, 1.25, 1.75, 2.25], f: [0.75, 1.0, 1.5, 2.0] },
    ohp:        { name: 'Жим стоя',       m: [0.35, 0.5, 0.7, 0.9], f: [0.2, 0.35, 0.5, 0.7] },
    barbell_row:{ name: 'Тяга в наклоне', m: [0.5, 0.75, 1.0, 1.25], f: [0.35, 0.5, 0.7, 1.0] },
    pullup:     { name: 'Подтягивания',   m: [0, 0, 0, 0], f: [0, 0, 0, 0] }
  };
  var LEVEL_NAMES = ['Новичок', 'Любитель', 'Средний', 'Продвинутый', 'Элита'];

  function strengthLevel(exId, oneRM, bodyweight, sex) {
    var std = STRENGTH_STANDARDS[exId];
    if (!std || !oneRM || !bodyweight) return null;
    var ratios = std[sex === 'f' ? 'f' : 'm'];
    var ratio = oneRM / bodyweight;
    var idx = 0;
    for (var i = 0; i < ratios.length; i++) if (ratio >= ratios[i]) idx = i + 1;
    return {
      level: idx,
      name: LEVEL_NAMES[idx],
      ratio: Math.round(ratio * 100) / 100,
      next: idx < 4 ? Math.round(ratios[idx] * bodyweight * 10) / 10 : null,
      nextName: idx < 4 ? LEVEL_NAMES[idx + 1] : null
    };
  }

  /* ---------- Планы по умолчанию для дней недели ---------- */
  function weekdayOfProgram(program, date) {
    /* ротация: считаем от понедельника текущей недели */
    var d = new Date(date || Date.now());
    var dow = (d.getDay() + 6) % 7; /* 0 = Пн */
    if (program.rotation) {
      var idx = dow % program.days.length;
      return program.days[idx];
    }
    /* фиксированные дни: Пн/Ср/Пт или Пн/Чт и т.п. */
    var map = program.days.length === 3 ? [0, 2, 4] : program.days.length === 2 ? [0, 3] : [0, 1, 2, 3, 4, 5, 6];
    var pos = map.indexOf(dow);
    return pos >= 0 ? program.days[pos % program.days.length] : null;
  }

  /* ---------- Экспорт ---------- */
  GM.programs = {
    MUSCLES: MUSCLES,
    MUSCLE_BY_ID: MUSCLE_BY_ID,
    EXERCISES: EXERCISES,
    EX_BY_ID: EX_BY_ID,
    PROGRAMS: PROGRAMS,
    PROGRESSION_MODES: PROGRESSION_MODES,
    STRENGTH_STANDARDS: STRENGTH_STANDARDS,
    LEVEL_NAMES: LEVEL_NAMES,
    getExercise: getExercise,
    exName: exName,
    muscleName: muscleName,
    getProgram: getProgram,
    alternatives: alternatives,
    nextTarget: nextTarget,
    epley: epley,
    strengthLevel: strengthLevel,
    weekdayOfProgram: weekdayOfProgram,
    round2: round2
  };
})(typeof window !== 'undefined' ? window : this);
