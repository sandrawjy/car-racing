// Game Definitions: Characters, Karts, Tracks, Items

window.GAME_DATA = {
  characters: [
    {
      id: 'bandi',
      name: 'Bandi "Turbo"',
      species: 'Bandicoot Marsupial',
      emoji: '🦊',
      color: '#ff6b1a',
      accent: '#2563eb',
      perk: '+8% Drift Charge',
      quote: '"Whoa! Waktunya nge-drift dan rebut Buah Wumpa!"',
      stats: { speed: 78, accel: 82, handling: 82, drift: 90 },
      modifiers: { speed: 1.0, accel: 1.02, handling: 1.02, driftCharge: 1.08, boostDur: 1.0 }
    },
    {
      id: 'koko',
      name: 'Koko "Tech"',
      species: 'Genius Inventor',
      emoji: '👩‍🔧',
      color: '#fbbf24',
      accent: '#ec4899',
      perk: '+10% Akselerasi',
      quote: '"Kalkulasi sudut belok selesai... 100% siap menyalip!"',
      stats: { speed: 74, accel: 94, handling: 88, drift: 82 },
      modifiers: { speed: 0.98, accel: 1.10, handling: 1.06, driftCharge: 1.0, boostDur: 1.0 }
    },
    {
      id: 'cortexa',
      name: 'Dr. Cortexa',
      species: 'Mad Scientist',
      emoji: '🧪',
      color: '#eab308',
      accent: '#7c3aed',
      perk: '+9% Top Speed',
      quote: '"Teknologi N-Turbo ku takkan bisa dikalahkan!"',
      stats: { speed: 94, accel: 72, handling: 74, drift: 80 },
      modifiers: { speed: 1.09, accel: 0.95, handling: 0.95, driftCharge: 1.0, boostDur: 1.05 }
    },
    {
      id: 'dingo',
      name: 'Tiga "Bison" Dingo',
      species: 'Pyro Heavyweight',
      emoji: '🐊',
      color: '#16a34a',
      accent: '#f97316',
      perk: '+15% Durasi Turbo',
      quote: '"Makin panas mesinnya, makin kencang ledakannya!"',
      stats: { speed: 88, accel: 70, handling: 72, drift: 86 },
      modifiers: { speed: 1.05, accel: 0.94, handling: 0.94, driftCharge: 1.02, boostDur: 1.15 }
    },
    {
      id: 'pura',
      name: 'Pura "Shadow"',
      species: 'Ninja Tiger',
      emoji: '🐯',
      color: '#f59e0b',
      accent: '#ef4444',
      perk: '+12% Handling Tajam',
      quote: '"Tikungan setajam apa pun kulibas tanpa rem!"',
      stats: { speed: 76, accel: 86, handling: 96, drift: 88 },
      modifiers: { speed: 0.99, accel: 1.04, handling: 1.12, driftCharge: 1.05, boostDur: 1.0 }
    }
  ],

  karts: [
    {
      id: 'buggy',
      name: 'Bandicoot Buggy',
      type: 'Classic CTR Kart',
      emoji: '🏎️',
      bodyColor: '#ff4d1a',
      trimColor: '#ffd000',
      wheelRadius: 0.44,
      desc: 'Seimbang, lincah, dan responsif untuk segala sirkuit.',
      stats: { speed: 80, accel: 82, handling: 84, drift: 85 },
      modifiers: { speed: 1.0, accel: 1.0, handling: 1.0, driftCharge: 1.02, offroadGrip: 1.0 }
    },
    {
      id: 'rocket',
      name: 'N-Gin Rocket Jet',
      type: 'Hyper Aero Racer',
      emoji: '🚀',
      bodyColor: '#7c3aed',
      trimColor: '#00e5ff',
      wheelRadius: 0.40,
      desc: 'Top speed tertinggi dengan turbin jet ganda di sisi bodi.',
      stats: { speed: 96, accel: 72, handling: 74, drift: 80 },
      modifiers: { speed: 1.09, accel: 0.94, handling: 0.94, driftCharge: 0.98, offroadGrip: 0.92 }
    },
    {
      id: 'monster',
      name: 'Wumpa Monster 4x4',
      type: 'Offroad Crusher',
      emoji: '🚙',
      bodyColor: '#10b981',
      trimColor: '#facc15',
      wheelRadius: 0.56,
      desc: 'Ban raksasa! Tidak melambat saat melewati pasir atau rumput.',
      stats: { speed: 82, accel: 76, handling: 76, drift: 78 },
      modifiers: { speed: 1.02, accel: 0.97, handling: 0.96, driftCharge: 0.96, offroadGrip: 1.35 }
    },
    {
      id: 'cyber',
      name: 'Cyber Drift Hyper',
      type: 'Neon Street Prototype',
      emoji: '⚡',
      bodyColor: '#e2e8f0',
      trimColor: '#00f0ff',
      wheelRadius: 0.42,
      desc: 'Akselerasi kilat & pengisian drift turbo super cepat.',
      stats: { speed: 82, accel: 94, handling: 92, drift: 96 },
      modifiers: { speed: 1.01, accel: 1.09, handling: 1.08, driftCharge: 1.12, offroadGrip: 0.95 }
    }
  ],

  tracks: [
    {
      id: 'beach',
      name: 'N. Sanity Beach',
      subtitle: 'Pantai Tropis & Jembatan Kayu',
      difficulty: 'Mudah',
      themeColor: '#0ea5e9',
      skyTop: '#1d8cf8',
      skyBottom: '#a5f3fc',
      fogColor: '#8ce0ff',
      groundColor: '#f3d285',
      waterColor: '#0284c7',
      roadColor: '#d9b375',
      roadLineColor: '#fff5d6',
      kerbA: '#ff4d1a',
      kerbB: '#ffffff',
      railColor: '#92400e',
      roadWidth: 18,
      grip: 1.0,
      offroadSlowdown: 0.62,
      laps: 3,
      propType: 'beach',
      // Closed 3D loop (counter-clockwise / clockwise)
      points: [
        [0, 0.5, 0],
        [45, 0.5, 0],
        [95, 2.5, -18],
        [125, 5.5, -62],
        [110, 4.0, -115],
        [62, 1.5, -135],
        [18, 1.0, -108],
        [-22, 3.5, -125],
        [-78, 6.0, -120],
        [-115, 3.0, -76],
        [-102, 1.2, -26],
        [-58, 0.5, -4]
      ],
      turboPads: [0.11, 0.46, 0.78],
      ramps: [0.30, 0.87]
    },
    {
      id: 'lava',
      name: 'Dino Lava Canyon',
      subtitle: 'Kawah Magma & Tulang Purba',
      difficulty: 'Sedang',
      themeColor: '#f97316',
      skyTop: '#2a0808',
      skyBottom: '#9a3412',
      fogColor: '#6b1d0c',
      groundColor: '#3f1d14',
      waterColor: '#ff4500',
      roadColor: '#473632',
      roadLineColor: '#ff9500',
      kerbA: '#ff5500',
      kerbB: '#261714',
      railColor: '#7c2d12',
      roadWidth: 16.5,
      grip: 0.98,
      offroadSlowdown: 0.55,
      laps: 3,
      propType: 'lava',
      points: [
        [0, 1.0, 0],
        [52, 2.0, 4],
        [108, 7.0, -24],
        [130, 11.5, -78],
        [88, 9.0, -132],
        [36, 4.0, -102],
        [-5, 8.5, -142],
        [-68, 12.0, -140],
        [-118, 6.0, -98],
        [-125, 2.5, -40],
        [-78, 1.0, -8]
      ],
      turboPads: [0.14, 0.42, 0.68, 0.90],
      ramps: [0.24, 0.60]
    },
    {
      id: 'snow',
      name: 'Polar Ice Peak',
      subtitle: 'Lintasan Es Licin & Kristal Salju',
      difficulty: 'Menantang',
      themeColor: '#38bdf8',
      skyTop: '#0f2547',
      skyBottom: '#bae6fd',
      fogColor: '#bfe6ff',
      groundColor: '#eef6ff',
      waterColor: '#0369a1',
      roadColor: '#7dd3fc',
      roadLineColor: '#ffffff',
      kerbA: '#0284c7',
      kerbB: '#f0f9ff',
      railColor: '#38bdf8',
      roadWidth: 17,
      grip: 0.80, // Slightly slippery ice! Encourages drifting
      offroadSlowdown: 0.65,
      laps: 3,
      propType: 'snow',
      points: [
        [0, 1.0, 0],
        [58, 1.0, 0],
        [114, 4.5, -30],
        [120, 10.5, -90],
        [68, 13.0, -138],
        [12, 7.0, -122],
        [-26, 4.5, -82],
        [-65, 9.5, -125],
        [-120, 11.0, -96],
        [-130, 4.5, -36],
        [-75, 1.5, -6]
      ],
      turboPads: [0.09, 0.37, 0.72],
      ramps: [0.21, 0.55, 0.85]
    },
    {
      id: 'neon',
      name: 'Neon Cortex Citadel',
      subtitle: 'Sirkuit Siber Kecepatan Tinggi',
      difficulty: 'Sulit',
      themeColor: '#d946ef',
      skyTop: '#050414',
      skyBottom: '#3b0764',
      fogColor: '#1e0836',
      groundColor: '#090b1a',
      waterColor: '#1e1b4b',
      roadColor: '#181a2c',
      roadLineColor: '#00f5ff',
      kerbA: '#f0abfc',
      kerbB: '#06b6d4',
      railColor: '#a855f7',
      roadWidth: 16,
      grip: 1.05,
      offroadSlowdown: 0.58,
      laps: 3,
      propType: 'neon',
      points: [
        [0, 1.0, 0],
        [64, 1.0, 0],
        [126, 3.0, -20],
        [142, 8.0, -78],
        [98, 12.0, -135],
        [40, 8.0, -145],
        [8, 4.0, -96],
        [-32, 9.0, -138],
        [-94, 11.0, -132],
        [-136, 5.5, -75],
        [-115, 2.0, -18],
        [-62, 1.0, -2]
      ],
      turboPads: [0.08, 0.28, 0.52, 0.76, 0.92],
      ramps: [0.19, 0.65]
    }
  ],

  items: {
    turbo: {
      id: 'turbo',
      name: 'Nitro Turbo',
      juicedName: 'SUPER NITRO!',
      icon: '⚡',
      desc: 'Ledakan kecepatan instan!'
    },
    rocket: {
      id: 'rocket',
      name: 'Rudal Pencari',
      juicedName: 'RUDAL HIPER!',
      icon: '🚀',
      desc: 'Mengejar pembalap di depanmu!'
    },
    tnt: {
      id: 'tnt',
      name: 'Peti TNT',
      juicedName: 'PETI NITRO!',
      icon: '💣',
      desc: 'Jebakan peledak di belakangmu!'
    },
    shield: {
      id: 'shield',
      name: 'Topeng Totem',
      juicedName: 'TOTEM EMAS!',
      icon: '🎭',
      desc: 'Perisai kebal & tabrak lawan!'
    },
    shock: {
      id: 'shock',
      name: 'Gelombang Petir',
      juicedName: 'BADAI PETIR!',
      icon: '🌩️',
      desc: 'Menyambar semua lawan di depan!'
    }
  }
};
