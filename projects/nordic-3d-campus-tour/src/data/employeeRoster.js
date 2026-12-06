/**
 * 北歐風格 3D 互動辦公空間示範人物名冊（69 位虛構示範角色：41 男＋28 女）
 * - 所有姓名、工號與對話皆為公開展示用合成示範資料，不含任何真實人員個資。
 * - 完整保留 3D 空間座標、部門工位配置與碰撞箱驗證結構。
 */

export const EMPLOYEE_ROSTER = [
  {
    "id": "demo_D001",
    "empId": "D001",
    "name": "林冠宇",
    "englishName": "Alex",
    "deptCode": "3300",
    "deptName": "產品工程部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "manager",
    "title": "產品工程部經理",
    "dress": "formal_blazer",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "receding_senior",
    "glasses": "metal_thin",
    "prop": "tablet",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 深藍商務外套・白襯衫・牛津皮鞋",
    "mode": "stand_present",
    "roomId": "2G_PROD_LINE",
    "zoneLabel": "2G 智慧小產線（26 席）",
    "greeting": "你好！我是 產品工程部 的 Alex（林冠宇），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      22.4,
      -12.6
    ],
    "yaw": -1.57,
    "workSeat": {
      "pos": [
        24.07,
        -17.32
      ],
      "yaw": -1.571,
      "roomId": "2G_PROD_LINE",
      "zoneLabel": "2G 產品工程部主管席"
    }
  },
  {
    "id": "demo_D002",
    "empId": "D002",
    "name": "陳志明",
    "englishName": "Ethan",
    "deptCode": "1000",
    "deptName": "總經理室",
    "gender": "m",
    "genderLabel": "男",
    "rank": "exec",
    "title": "總經理",
    "dress": "formal_suit",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 正式深藍西裝・酒紅領帶・牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2D_GM_OFFICE",
    "zoneLabel": "2D 總經理室（9.7 坪）",
    "greeting": "你好！我是 總經理室 的 Ethan（陳志明），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -25.11,
      18.48
    ],
    "yaw": -1.571,
    "workSeat": {
      "pos": [
        -25.11,
        18.48
      ],
      "yaw": -1.571,
      "roomId": "2D_GM_OFFICE",
      "zoneLabel": "2D 總經理室（9.7 坪）"
    }
  },
  {
    "id": "demo_D003",
    "empId": "D003",
    "name": "張承翰",
    "englishName": "Liam",
    "deptCode": "5000",
    "deptName": "研發處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "exec",
    "title": "研發處處長",
    "dress": "formal_suit",
    "top": "suitCharcoal",
    "bottom": "charcoal",
    "footwear": "oxford",
    "hairStyle": "receding_senior",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👔 炭灰正式西裝・藍襯衫・牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2E_DIRECTOR_OFFICE",
    "zoneLabel": "2E 研發協理室（5.1 坪）",
    "greeting": "你好！我是 研發處 的 Liam（張承翰），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -49.16,
      -3.97
    ],
    "yaw": -3.142,
    "workSeat": {
      "pos": [
        -49.16,
        -3.97
      ],
      "yaw": -3.142,
      "roomId": "2E_DIRECTOR_OFFICE",
      "zoneLabel": "2E 研發協理室（5.1 坪）"
    }
  },
  {
    "id": "demo_D004",
    "empId": "D004",
    "name": "吳柏辰",
    "englishName": "Noah",
    "deptCode": "5300",
    "deptName": "軟體品質保證部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "manager",
    "title": "軟體品質保證部經理",
    "dress": "formal_blazer",
    "top": "suitCharcoal",
    "bottom": "charcoal",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👔 炭灰西裝外套・商務襯衫・牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體品質保證部主管席",
    "greeting": "你好！我是 軟體品質保證部 的 Noah（吳柏辰），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -39.44,
      -10.77
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -39.44,
        -10.77
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體品質保證部主管席"
    }
  },
  {
    "id": "demo_D005",
    "empId": "D005",
    "name": "王俊傑",
    "englishName": "Owen",
    "deptCode": "5100",
    "deptName": "軟體一部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "manager",
    "title": "軟體一部經理",
    "dress": "formal_blazer",
    "top": "suitNavy",
    "bottom": "charcoal",
    "footwear": "loafer",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 深藍商務西裝外套・白襯衫・樂福皮鞋",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體一部核心席",
    "greeting": "你好！我是 軟體一部 的 Owen（王俊傑），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -37.73,
      -12.52
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -37.73,
        -12.52
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體一部核心席"
    }
  },
  {
    "id": "demo_D006",
    "empId": "D006",
    "name": "李宇軒",
    "englishName": "Mason",
    "deptCode": "5100",
    "deptName": "軟體一部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體一部資深工程師",
    "dress": "sloppy_hoodie_shorts",
    "top": "hoodieOlive",
    "bottom": "shortsCharcoal",
    "footwear": "blue_white_slipper",
    "hairStyle": "messy_spikes",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "smirk",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・軍綠舊帽T・運動短褲・炸毛",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體一部工位",
    "greeting": "你好！我是 軟體一部 的 Mason（李宇軒），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -45.73,
      -12.52
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -45.73,
        -12.52
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體一部工位"
    },
    "freeWalk": {
      "waypoints": [
        {
          "x": -44.2,
          "z": -1.0,
          "pause": 2.6,
          "pauseAction": "nod"
        },
        {
          "x": -34.2,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -34.2,
          "z": -9.2,
          "pause": 3.0,
          "pauseAction": "nod"
        },
        {
          "x": -34.2,
          "z": -1.0,
          "pause": 1.8,
          "pauseAction": "nod"
        }
      ],
      "speed": 1.12,
      "zoneLabel": "自由時間・2E 研發走廊散步"
    }
  },
  {
    "id": "demo_D007",
    "empId": "D007",
    "name": "蔡宇翔",
    "englishName": "Caleb",
    "deptCode": "5100",
    "deptName": "軟體一部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體一部資深工程師",
    "dress": "sloppy_tee_shorts",
    "top": "techSlate",
    "bottom": "shortsNavy",
    "footwear": "black_slide",
    "hairStyle": "bedhead_shaggy",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 3,
      "hairCol": 0,
      "facialHair": "light_stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "calm",
      "tired": true
    },
    "outfitLabel": "🩴 黑運動拖・寬鬆灰藍T・海灘短褲",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體一部工位",
    "greeting": "你好！我是 軟體一部 的 Caleb（蔡宇翔），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -45.73,
      -10.77
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -45.73,
        -10.77
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體一部工位"
    }
  },
  {
    "id": "demo_D008",
    "empId": "D008",
    "name": "楊家豪",
    "englishName": "Nathan",
    "deptCode": "5100",
    "deptName": "軟體一部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體一部工程師",
    "dress": "sloppy_flannel_open",
    "top": "flannelBlue",
    "bottom": "jeans",
    "footwear": "flip_flop",
    "hairStyle": "middle_part",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 1,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": true
    },
    "outfitLabel": "🩴 夾腳拖・敞開藍格紋襯衫・寬鬆牛仔褲",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體一部工位",
    "greeting": "你好！我是 軟體一部 的 Nathan（楊家豪），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -47.44,
      -12.52
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -47.44,
        -12.52
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體一部工位"
    }
  },
  {
    "id": "demo_D009",
    "empId": "D009",
    "name": "許哲銘",
    "englishName": "Ryan",
    "deptCode": "5200",
    "deptName": "軟體二部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "manager",
    "title": "軟體二部經理",
    "dress": "smart_pm_vest",
    "top": "pmVestNavy",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 藏青商務背心・白襯衫・西裝褲・皮鞋",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體二部主管席",
    "greeting": "你好！我是 軟體二部 的 Ryan（許哲銘），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -37.73,
      -10.77
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -37.73,
        -10.77
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體二部主管席"
    }
  },
  {
    "id": "demo_D010",
    "empId": "D010",
    "name": "鄭子豪",
    "englishName": "Dylan",
    "deptCode": "3000",
    "deptName": "運營處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "exec",
    "title": "運營處處長",
    "dress": "formal_suit",
    "top": "suitCharcoal",
    "bottom": "charcoal",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👔 深炭灰全套西裝・銀藍領帶・牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2F_VP_OFFICE",
    "zoneLabel": "2F VP 主管室（7 坪）",
    "greeting": "你好！我是 運營處 的 Dylan（鄭子豪），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -16.91,
      -19.02
    ],
    "yaw": -0.0,
    "workSeat": {
      "pos": [
        -16.91,
        -19.02
      ],
      "yaw": -0.0,
      "roomId": "2F_VP_OFFICE",
      "zoneLabel": "2F VP 主管室（7 坪）"
    }
  },
  {
    "id": "demo_D011",
    "empId": "D011",
    "name": "謝明軒",
    "englishName": "Logan",
    "deptCode": "4100",
    "deptName": "硬體研發部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "manager",
    "title": "硬體研發部經理",
    "dress": "formal_blazer",
    "top": "suitTaupe",
    "bottom": "charcoal",
    "footwear": "oxford",
    "hairStyle": "receding_senior",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👔 暖褐商務西裝外套・白襯衫・棕牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2F_DIRECTOR_OFFICE",
    "zoneLabel": "2F 硬體研發主管室（5.3 坪）",
    "greeting": "你好！我是 硬體研發部 的 Logan（謝明軒），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -25.81,
      -19.12
    ],
    "yaw": -0.0,
    "workSeat": {
      "pos": [
        -25.81,
        -19.12
      ],
      "yaw": -0.0,
      "roomId": "2F_DIRECTOR_OFFICE",
      "zoneLabel": "2F 硬體研發主管室（5.3 坪）"
    }
  },
  {
    "id": "demo_D012",
    "empId": "D012",
    "name": "郭哲瑋",
    "englishName": "Aaron",
    "deptCode": "2000",
    "deptName": "物聯網業務處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "exec",
    "title": "物聯網業務處處長",
    "dress": "formal_suit",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "slick_back",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 藏青全套西裝・酒紅領帶・油頭・皮鞋",
    "mode": "sit_type",
    "roomId": "2D_VP_OFFICE",
    "zoneLabel": "2D VP 主管室（7.9 坪）",
    "greeting": "你好！我是 物聯網業務處 的 Aaron（郭哲瑋），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -47.96,
      18.83
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -47.96,
        18.83
      ],
      "yaw": 1.571,
      "roomId": "2D_VP_OFFICE",
      "zoneLabel": "2D VP 主管室（7.9 坪）"
    }
  },
  {
    "id": "demo_D013",
    "empId": "D013",
    "name": "洪品睿",
    "englishName": "Evan",
    "deptCode": "2100",
    "deptName": "業務部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "manager",
    "title": "業務部經理",
    "dress": "formal_suit",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "slick_back",
    "glasses": "none",
    "prop": "briefcase",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 筆挺深藍西裝・領帶・牛津皮鞋・皮革公事包",
    "mode": "walk",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D 蜂巢業務區 ↔ 2C 展示廳",
    "greeting": "你好！我是 業務部 的 Evan（洪品睿），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": -33.6,
        "z": 5.4,
        "pause": 3.0,
        "pauseAction": "nod"
      },
      {
        "x": -33.6,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 9.8,
        "pause": 3.2,
        "pauseAction": "wave"
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -33.6,
        "z": -1.0,
        "pause": 0
      }
    ],
    "speed": 1.22,
    "workSeat": {
      "pos": [
        -34.6,
        9.33
      ],
      "yaw": 2.356,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 業務部主管席"
    }
  },
  {
    "id": "demo_D014",
    "empId": "D014",
    "name": "邱冠廷",
    "englishName": "Gavin",
    "deptCode": "2001",
    "deptName": "業務處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "exec",
    "title": "業務處處長",
    "dress": "formal_suit",
    "top": "suitBlack",
    "bottom": "black",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 經典黑西裝・白襯衫領帶・亮面牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2D_DIRECTOR_OFFICE_56",
    "zoneLabel": "2D 業務處主管室（5.6 坪）",
    "greeting": "你好！我是 業務處 的 Gavin（邱冠廷），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -48.06,
      12.23
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -48.06,
        12.23
      ],
      "yaw": 1.571,
      "roomId": "2D_DIRECTOR_OFFICE_56",
      "zoneLabel": "2D 業務處主管室（5.6 坪）"
    }
  },
  {
    "id": "demo_D015",
    "empId": "D015",
    "name": "曾昱辰",
    "englishName": "Nolan",
    "deptCode": "2100",
    "deptName": "業務部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "sales",
    "title": "國際業務開發代表",
    "dress": "formal_suit",
    "top": "suitCharcoal",
    "bottom": "charcoal",
    "footwear": "oxford",
    "hairStyle": "curly_short",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 3,
      "hairCol": 0,
      "facialHair": "full_trimmed",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 修身炭灰西裝・深邃立體五官與俐落絡腮短鬍",
    "mode": "stand_coffee",
    "roomId": "2C_SHOWROOM",
    "zoneLabel": "2C 產品展示廳門前",
    "greeting": "你好！我是 業務部 的 Nolan（曾昱辰），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -17.3,
      8.6
    ],
    "yaw": 0.72,
    "workSeat": {
      "pos": [
        -40.71,
        11.43
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 蜂巢業務區"
    }
  },
  {
    "id": "demo_D016",
    "empId": "D016",
    "name": "陳思穎",
    "englishName": "Maya",
    "deptCode": "1000",
    "deptName": "總經理室",
    "gender": "f",
    "genderLabel": "女",
    "rank": "exec",
    "title": "總經理室特助",
    "dress": "formal_blazer_skirt",
    "top": "suitIvory",
    "bottom": "navy",
    "footwear": "heels",
    "hairStyle": "elegant_updo",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 米白西裝套裝・過膝窄裙・高跟鞋",
    "mode": "walk",
    "roomId": "2C_BAR_LOUNGE",
    "zoneLabel": "總經理室 ↔ 2C 迎賓大廳",
    "greeting": "你好！我是 總經理室 的 Maya（陳思穎），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": -10.2,
        "z": 7.4,
        "pause": 3.0,
        "pauseAction": "coffee"
      },
      {
        "x": -17.6,
        "z": 7.4,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 11.4,
        "pause": 3.2,
        "pauseAction": "wave"
      },
      {
        "x": -17.6,
        "z": 7.4,
        "pause": 0
      }
    ],
    "speed": 1.12,
    "workSeat": {
      "pos": [
        -25.25,
        12.59
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 總經理室外特助席"
    }
  },
  {
    "id": "demo_D017",
    "empId": "D017",
    "name": "林品妍",
    "englishName": "Nora",
    "deptCode": "6200",
    "deptName": "管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "manager",
    "title": "管理部經理",
    "dress": "formal_blazer",
    "top": "suitCharcoal",
    "bottom": "charcoal",
    "footwear": "heels",
    "hairStyle": "elegant_updo",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 深灰合身西裝套裝・高跟鞋・知性盤髮",
    "mode": "sit_type",
    "roomId": "2D_ADMIN_OPEN",
    "zoneLabel": "2D 管理部主管席",
    "greeting": "你好！我是 管理部 的 Nora（林品妍），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -39.61,
      18.5
    ],
    "yaw": -0.0,
    "workSeat": {
      "pos": [
        -39.61,
        18.5
      ],
      "yaw": -0.0,
      "roomId": "2D_ADMIN_OPEN",
      "zoneLabel": "2D 管理部主管席"
    }
  },
  {
    "id": "demo_D018",
    "empId": "D018",
    "name": "廖威誠",
    "englishName": "Miles",
    "deptCode": "2300",
    "deptName": "客戶服務部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "manager",
    "title": "客戶服務部經理",
    "dress": "formal_blazer",
    "top": "suitCharcoal",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "tablet",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 深灰商務西裝外套・白襯衫・牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D 客戶服務與支援區",
    "greeting": "你好！我是 客戶服務部 的 Miles（廖威誠），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -38.66,
      6.48
    ],
    "yaw": -0.785,
    "workSeat": {
      "pos": [
        -38.66,
        6.48
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 客戶服務與支援區"
    }
  },
  {
    "id": "demo_D019",
    "empId": "D019",
    "name": "張雅涵",
    "englishName": "Clara",
    "deptCode": "8100",
    "deptName": "專案管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "manager",
    "title": "專案管理部經理",
    "dress": "formal_blazer",
    "top": "suitTaupe",
    "bottom": "navy",
    "footwear": "heels",
    "hairStyle": "bob_cut",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 暖褐俐落西裝外套・白襯衫・高跟鞋・金屬眼鏡",
    "mode": "sit_type",
    "roomId": "2F_PM_OPEN",
    "zoneLabel": "2F PM 專案管理部主管席",
    "greeting": "你好！我是 專案管理部 的 Clara（張雅涵），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -24.935,
      -6.32
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -24.935,
        -6.32
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F PM 專案管理部主管席"
    },
    "freeWalk": {
      "waypoints": [
        {
          "x": -33.8,
          "z": -7.8,
          "pause": 3.0,
          "pauseAction": "nod"
        },
        {
          "x": -33.8,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -21.8,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -21.8,
          "z": -9.5,
          "pause": 2.8,
          "pauseAction": "nod"
        },
        {
          "x": -21.8,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -33.8,
          "z": -1.0,
          "pause": 2.0,
          "pauseAction": "nod"
        }
      ],
      "speed": 1.14,
      "zoneLabel": "自由時間・2F/2E 串門子交流"
    }
  },
  {
    "id": "demo_D020",
    "empId": "D020",
    "name": "王怡君",
    "englishName": "Hazel",
    "deptCode": "7000",
    "deptName": "WiFi無線通訊業務處",
    "gender": "f",
    "genderLabel": "女",
    "rank": "manager",
    "title": "WiFi無線通訊業務處經理",
    "dress": "formal_blazer_skirt",
    "top": "suitCharcoal",
    "bottom": "charcoal",
    "footwear": "heels",
    "hairStyle": "elegant_updo",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 炭灰女主管西裝套裝・高跟鞋・優雅盤髮",
    "mode": "stand_present",
    "roomId": "2C_LARGE_MEETING",
    "zoneLabel": "2C 12 人大會議室（9 坪）",
    "greeting": "你好！我是 WiFi無線通訊業務處 的 Hazel（王怡君），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -19.45,
      13.85
    ],
    "yaw": -2.2,
    "workSeat": {
      "pos": [
        -31.11,
        11.43
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D WiFi 業務處主管席"
    }
  },
  {
    "id": "demo_D021",
    "empId": "D021",
    "name": "李佳穎",
    "englishName": "Iris",
    "deptCode": "7000",
    "deptName": "WiFi無線通訊業務處",
    "gender": "f",
    "genderLabel": "女",
    "rank": "sales",
    "title": "WiFi業務資深專員",
    "dress": "office_skirt",
    "top": "pmOat",
    "bottom": "charcoal",
    "footwear": "heels",
    "hairStyle": "long_straight",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 0,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 燕麥都會襯衫・深灰窄裙・高跟鞋・長直髮",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D WiFi 業務蜂巢區",
    "greeting": "你好！我是 WiFi無線通訊業務處 的 Iris（李佳穎），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -28.71,
      6.83
    ],
    "yaw": -0.785,
    "workSeat": {
      "pos": [
        -28.71,
        6.83
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D WiFi 業務蜂巢區"
    }
  },
  {
    "id": "demo_D022",
    "empId": "D022",
    "name": "賴威廷",
    "englishName": "Julian",
    "deptCode": "8100",
    "deptName": "專案管理部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "pm",
    "title": "資深專案經理 PM",
    "dress": "smart_pm_vest",
    "top": "pmVestCharcoal",
    "bottom": "charcoal",
    "footwear": "loafer",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👞 炭灰西裝背心・白襯衫・樂福鞋・細框眼鏡",
    "mode": "sit_type",
    "roomId": "2F_PM_OPEN",
    "zoneLabel": "2F PM 開放辦公區",
    "greeting": "你好！我是 專案管理部 的 Julian（賴威廷），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -24.09,
      -13.37
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -24.09,
        -13.37
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F PM 開放辦公區"
    }
  },
  {
    "id": "demo_D023",
    "empId": "D023",
    "name": "吳欣怡",
    "englishName": "Elena",
    "deptCode": "7000",
    "deptName": "WiFi無線通訊業務處",
    "gender": "f",
    "genderLabel": "女",
    "rank": "sales",
    "title": "WiFi業務專員",
    "dress": "formal_blazer_skirt",
    "top": "suitTaupe",
    "bottom": "navy",
    "footwear": "heels",
    "hairStyle": "wavy_long",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 1,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 暖褐西裝外套・藏青裙・跟鞋・波浪長髮",
    "mode": "sit_chat",
    "roomId": "2C_LARGE_MEETING",
    "zoneLabel": "2C 12 人大會議室",
    "greeting": "你好！我是 WiFi無線通訊業務處 的 Elena（吳欣怡），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -20.21,
      16.13
    ],
    "yaw": -1.571,
    "workSeat": {
      "pos": [
        -29.95,
        12.59
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D WiFi 業務處辦公席"
    }
  },
  {
    "id": "demo_D024",
    "empId": "D024",
    "name": "徐子翔",
    "englishName": "Adrian",
    "deptCode": "7000",
    "deptName": "WiFi無線通訊業務處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "sales",
    "title": "WiFi業務資深經理",
    "dress": "formal_suit",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 挺拔深藍商務西裝・白襯衫・牛津皮鞋",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D WiFi 業務蜂巢區",
    "greeting": "你好！我是 WiFi無線通訊業務處 的 Adrian（徐子翔），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -27.55,
      7.99
    ],
    "yaw": -0.785,
    "workSeat": {
      "pos": [
        -27.55,
        7.99
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D WiFi 業務蜂巢區"
    },
    "freeWalk": {
      "waypoints": [
        {
          "x": -17.6,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -17.6,
          "z": 9.8,
          "pause": 3.2,
          "pauseAction": "wave"
        },
        {
          "x": -17.6,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -33.6,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -33.6,
          "z": 5.4,
          "pause": 3.0,
          "pauseAction": "nod"
        },
        {
          "x": -33.6,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": 5.8,
          "pause": 0
        }
      ],
      "speed": 1.15,
      "zoneLabel": "自由時間・2D/2C 交誼廳走動"
    }
  },
  {
    "id": "demo_D025",
    "empId": "D025",
    "name": "周楷倫",
    "englishName": "Victor",
    "deptCode": "7000",
    "deptName": "WiFi無線通訊業務處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "sales",
    "title": "WiFi業務協理／資深代表",
    "dress": "formal_blazer",
    "top": "suitCharcoal",
    "bottom": "charcoal",
    "footwear": "oxford",
    "hairStyle": "slick_back",
    "glasses": "metal_thin",
    "prop": "briefcase",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👔 深灰商務西裝・細框眼鏡・亮面皮鞋",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D WiFi 業務蜂巢區",
    "greeting": "你好！我是 WiFi無線通訊業務處 的 Victor（周楷倫），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -30.06,
      8.17
    ],
    "yaw": 2.356,
    "workSeat": {
      "pos": [
        -30.06,
        8.17
      ],
      "yaw": 2.356,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D WiFi 業務蜂巢區"
    }
  },
  {
    "id": "demo_D026",
    "empId": "D026",
    "name": "葉峻豪",
    "englishName": "Derek",
    "deptCode": "2300",
    "deptName": "客戶服務部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "staff",
    "title": "客戶服務技術專員",
    "dress": "business_casual",
    "top": "pmMistBlue",
    "bottom": "khaki",
    "footwear": "sneaker",
    "hairStyle": "curly_short",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👟 霧藍商務休閒襯衫・卡其褲・休閒鞋・眼鏡",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D 客戶服務與支援區",
    "greeting": "你好！我是 客戶服務部 的 Derek（葉峻豪），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -37.5,
      7.64
    ],
    "yaw": -0.785,
    "workSeat": {
      "pos": [
        -37.5,
        7.64
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 客戶服務與支援區"
    }
  },
  {
    "id": "demo_D027",
    "empId": "D027",
    "name": "蘇柏諺",
    "englishName": "Trevor",
    "deptCode": "5100",
    "deptName": "軟體一部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體一部工程師",
    "dress": "sloppy_hoodie_shorts",
    "top": "hoodieCharcoal",
    "bottom": "shortsCharcoal",
    "footwear": "blue_white_slipper",
    "hairStyle": "messy_spikes",
    "glasses": "black_frame",
    "prop": "iced_coffee",
    "face": {
      "skin": 0,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・炭灰連帽T・短褲・冰美式",
    "mode": "walk",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體一部 ↔ 2C 吧台",
    "greeting": "你好！我是 軟體一部 的 Trevor（蘇柏諺），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": -12.6,
        "z": 7.4,
        "pause": 3.8,
        "pauseAction": "coffee"
      },
      {
        "x": -17.6,
        "z": 7.4,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 1.6,
        "pauseAction": "nod"
      },
      {
        "x": -33.8,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -33.8,
        "z": -8.6,
        "pause": 3.4,
        "pauseAction": "nod"
      },
      {
        "x": -33.8,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 7.4,
        "pause": 0
      }
    ],
    "speed": 1.18,
    "workSeat": {
      "pos": [
        -45.785,
        -8.27
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體一部辦公席"
    }
  },
  {
    "id": "demo_D028",
    "empId": "D028",
    "name": "蔡沛珊",
    "englishName": "Naomi",
    "deptCode": "3300",
    "deptName": "產品工程部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "engineer",
    "title": "產品工程師",
    "dress": "sloppy_hoodie_pants",
    "top": "hoodieCharcoal",
    "bottom": "jeansDark",
    "footwear": "black_slide",
    "hairStyle": "high_ponytail",
    "glasses": "black_frame",
    "prop": "devboard",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "🩴 黑運動拖・寬鬆炭灰帽T・高馬尾・治具板",
    "mode": "stand_lab",
    "roomId": "2G_PROD_LINE",
    "zoneLabel": "2G 小產線工作台",
    "greeting": "你好！我是 產品工程部 的 Naomi（蔡沛珊），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      22.2,
      -15.6
    ],
    "yaw": 1.57,
    "workSeat": {
      "pos": [
        24.07,
        -15.72
      ],
      "yaw": -1.571,
      "roomId": "2G_PROD_LINE",
      "zoneLabel": "2G 產品工程部辦公席"
    }
  },
  {
    "id": "demo_D029",
    "empId": "D029",
    "name": "楊芷晴",
    "englishName": "Stella",
    "deptCode": "5000",
    "deptName": "研發處",
    "gender": "f",
    "genderLabel": "女",
    "rank": "engineer",
    "title": "研發處工程師",
    "dress": "sloppy_hoodie_pants",
    "top": "hoodieSage",
    "bottom": "jeansDark",
    "footwear": "black_slide",
    "hairStyle": "messy_bun",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "calm",
      "tired": true
    },
    "outfitLabel": "🩴 黑運動拖・寬鬆鼠尾草帽T・抓夾包頭",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體研發區",
    "greeting": "你好！我是 研發處 的 Stella（楊芷晴），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -39.44,
      -12.52
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -39.44,
        -12.52
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體研發區"
    }
  },
  {
    "id": "demo_D030",
    "empId": "D030",
    "name": "莊彥廷",
    "englishName": "Colin",
    "deptCode": "6200",
    "deptName": "管理部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "staff",
    "title": "管理部專員",
    "dress": "business_casual",
    "top": "pmOat",
    "bottom": "khaki",
    "footwear": "loafer",
    "hairStyle": "side_part_exec",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 淺燕麥襯衫・卡其西裝褲・樂福鞋",
    "mode": "sit_type",
    "roomId": "2D_ADMIN_OPEN",
    "zoneLabel": "2D 管理部辦公區",
    "greeting": "你好！我是 管理部 的 Colin（莊彥廷），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -38.61,
      16.74
    ],
    "yaw": -3.142,
    "workSeat": {
      "pos": [
        -38.61,
        16.74
      ],
      "yaw": -3.142,
      "roomId": "2D_ADMIN_OPEN",
      "zoneLabel": "2D 管理部辦公區"
    },
    "freeWalk": {
      "waypoints": [
        {
          "x": -17.6,
          "z": 10.6,
          "pause": 2.8,
          "pauseAction": "nod"
        },
        {
          "x": -17.6,
          "z": 7.4,
          "pause": 0
        },
        {
          "x": -11.4,
          "z": 7.4,
          "pause": 3.2,
          "pauseAction": "wave"
        },
        {
          "x": -15.6,
          "z": 7.4,
          "pause": 2.4,
          "pauseAction": "coffee"
        }
      ],
      "speed": 1.1,
      "zoneLabel": "自由時間・2C 吧台巡禮"
    }
  },
  {
    "id": "demo_D031",
    "empId": "D031",
    "name": "呂柏均",
    "englishName": "Blake",
    "deptCode": "5000",
    "deptName": "研發處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "研發處資深工程師",
    "dress": "sloppy_flannel_open",
    "top": "flannelRust",
    "bottom": "shortsCharcoal",
    "footwear": "blue_white_slipper",
    "hairStyle": "messy_spikes",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "smirk",
      "tired": true
    },
    "outfitLabel": "🩴 台灣藍白拖・敞開格紋襯衫・短褲",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體研發區",
    "greeting": "你好！我是 研發處 的 Blake（呂柏均），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -44.03,
      -12.52
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -44.03,
        -12.52
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體研發區"
    },
    "freeWalk": {
      "waypoints": [
        {
          "x": -33.8,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -33.8,
          "z": -8.6,
          "pause": 3.4,
          "pauseAction": "nod"
        },
        {
          "x": -33.8,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -17.6,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -17.6,
          "z": 7.4,
          "pause": 0
        },
        {
          "x": -12.6,
          "z": 7.4,
          "pause": 3.8,
          "pauseAction": "coffee"
        },
        {
          "x": -17.6,
          "z": 7.4,
          "pause": 0
        },
        {
          "x": -17.6,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": -1.0,
          "pause": 1.6,
          "pauseAction": "nod"
        }
      ],
      "speed": 1.18,
      "zoneLabel": "自由時間・去 2C 吧台買咖啡"
    }
  },
  {
    "id": "demo_D032",
    "empId": "D032",
    "name": "江承恩",
    "englishName": "Grant",
    "deptCode": "7000",
    "deptName": "WiFi無線通訊業務處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "sales",
    "title": "WiFi業務代表",
    "dress": "formal_blazer",
    "top": "suitNavy",
    "bottom": "charcoal",
    "footwear": "oxford",
    "hairStyle": "middle_part",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 1,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 藏青西裝外套・白襯衫・中分俐落短髮・皮鞋",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D WiFi 業務蜂巢區",
    "greeting": "你好！我是 WiFi無線通訊業務處 的 Grant（江承恩），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -28.9,
      9.33
    ],
    "yaw": 2.356,
    "workSeat": {
      "pos": [
        -28.9,
        9.33
      ],
      "yaw": 2.356,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D WiFi 業務蜂巢區"
    }
  },
  {
    "id": "demo_D033",
    "empId": "D033",
    "name": "許詩涵",
    "englishName": "Audrey",
    "deptCode": "3300",
    "deptName": "產品工程部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "engineer",
    "title": "產品工程師",
    "dress": "sloppy_tee_pants",
    "top": "techSage",
    "bottom": "jeans",
    "footwear": "sneaker",
    "hairStyle": "bob_cut",
    "glasses": "black_frame",
    "prop": "laptop",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👟 小白鞋・寬鬆霧綠科技T・鮑伯短髮・筆電",
    "mode": "stand_lab",
    "roomId": "2G_PROD_LINE",
    "zoneLabel": "2G 小產線工作台",
    "greeting": "你好！我是 產品工程部 的 Audrey（許詩涵），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      22.2,
      -14.1
    ],
    "yaw": -1.57,
    "workSeat": {
      "pos": [
        24.07,
        -14.12
      ],
      "yaw": -1.571,
      "roomId": "2G_PROD_LINE",
      "zoneLabel": "2G 產品工程部辦公席"
    }
  },
  {
    "id": "demo_D034",
    "empId": "D034",
    "name": "何宇晨",
    "englishName": "Felix",
    "deptCode": "3300",
    "deptName": "產品工程部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "產品工程師",
    "dress": "sloppy_tee_shorts",
    "top": "techSlate",
    "bottom": "shortsCharcoal",
    "footwear": "blue_white_slipper",
    "hairStyle": "buzz_cut",
    "glasses": "black_frame",
    "prop": "devboard",
    "face": {
      "skin": 3,
      "hairCol": 0,
      "facialHair": "light_stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・寬鬆科技T・短褲・Wi-Fi 7 測試機",
    "mode": "walk",
    "roomId": "2G_PROD_LINE",
    "zoneLabel": "2G 小產線 ↔ 2H 倉庫 A 倉",
    "greeting": "你好！我是 產品工程部 的 Felix（何宇晨），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": 23.6,
        "z": -9.75,
        "pause": 2.8,
        "pauseAction": "nod"
      },
      {
        "x": 35.3,
        "z": -9.75,
        "pause": 0
      },
      {
        "x": 35.3,
        "z": -9.05,
        "pause": 0
      },
      {
        "x": 38.0,
        "z": -9.05,
        "pause": 3.2,
        "pauseAction": "nod"
      },
      {
        "x": 35.3,
        "z": -9.05,
        "pause": 0
      },
      {
        "x": 35.3,
        "z": -9.75,
        "pause": 0
      },
      {
        "x": 23.6,
        "z": -9.75,
        "pause": 0
      },
      {
        "x": 23.6,
        "z": -1.7,
        "pause": 2.2,
        "pauseAction": "nod"
      }
    ],
    "speed": 1.18,
    "workSeat": {
      "pos": [
        24.07,
        -12.52
      ],
      "yaw": -1.571,
      "roomId": "2G_PROD_LINE",
      "zoneLabel": "2G 產品工程部辦公席"
    }
  },
  {
    "id": "demo_D035",
    "empId": "D035",
    "name": "蕭俊廷",
    "englishName": "Oscar",
    "deptCode": "6000",
    "deptName": "行政處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "exec",
    "title": "行政處處長",
    "dress": "formal_suit",
    "top": "suitBlack",
    "bottom": "black",
    "footwear": "oxford",
    "hairStyle": "slick_back",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👔 炭黑正式西裝・領帶・牛津皮鞋・油頭",
    "mode": "walk",
    "roomId": "2C_BAR_LOUNGE",
    "zoneLabel": "2C 迎賓大廳 ↔ 西翼主走廊",
    "greeting": "你好！我是 行政處 的 Oscar（蕭俊廷），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": -17.6,
        "z": 7.4,
        "pause": 2.4,
        "pauseAction": "wave"
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 2.2,
        "pauseAction": "nod"
      },
      {
        "x": -15.2,
        "z": -1.0,
        "pause": 2.6,
        "pauseAction": "nod"
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      }
    ],
    "speed": 1.14,
    "workSeat": {
      "pos": [
        -30.33,
        17.78
      ],
      "yaw": -1.571,
      "roomId": "2D_ADMIN_OPEN",
      "zoneLabel": "2D 行政處處長寬桌席"
    }
  },
  {
    "id": "demo_D036",
    "empId": "D036",
    "name": "羅子軒",
    "englishName": "Simon",
    "deptCode": "5300",
    "deptName": "軟體品質保證部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體品質保證工程師",
    "dress": "sloppy_hoodie_shorts",
    "top": "hoodieOlive",
    "bottom": "shortsNavy",
    "footwear": "blue_white_slipper",
    "hairStyle": "bedhead_shaggy",
    "glasses": "black_frame",
    "prop": "devboard",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "smirk",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・寬鬆軍綠帽T・短褲・Wi-Fi 7 測試板",
    "mode": "stand_lab",
    "roomId": "2E_SW_LAB",
    "zoneLabel": "2E S/W Lab 實驗室",
    "greeting": "你好！我是 軟體品質保證部 的 Simon（羅子軒），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -36.4,
      -16.8
    ],
    "yaw": 0.35,
    "workSeat": {
      "pos": [
        -44.275,
        -8.27
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體品保部辦公席"
    }
  },
  {
    "id": "demo_D037",
    "empId": "D037",
    "name": "高品碩",
    "englishName": "Arthur",
    "deptCode": "5000",
    "deptName": "研發處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "研發處資深工程師（本專案作者）",
    "dress": "sloppy_hoodie_shorts",
    "top": "hoodieCharcoal",
    "bottom": "shortsNavy",
    "footwear": "blue_white_slipper",
    "hairStyle": "bedhead_shaggy",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "light_stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": true
    },
    "outfitLabel": "🩴 經典藍白拖・深灰寬鬆帽T・短褲・黑框眼鏡",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體研發區（Alex 示範席）",
    "greeting": "你好！我是 研發處 的 Arthur（高品碩），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -44.03,
      -10.77
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -44.03,
        -10.77
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體研發區（Alex 示範席）"
    }
  },
  {
    "id": "demo_D038",
    "empId": "D038",
    "name": "潘彥宇",
    "englishName": "Leon",
    "deptCode": "4100",
    "deptName": "硬體研發部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "硬體研發工程師",
    "dress": "sloppy_flannel_open",
    "top": "flannelRust",
    "bottom": "jeansDark",
    "footwear": "blue_white_slipper",
    "hairStyle": "messy_spikes",
    "glasses": "black_frame",
    "prop": "devboard",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・敞開紅格紋襯衫・牛仔褲・開發板",
    "mode": "stand_lab",
    "roomId": "2F_HW_LAB",
    "zoneLabel": "2F H/W 射頻實驗室",
    "greeting": "你好！我是 硬體研發部 的 Leon（潘彥宇），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -30.3,
      -15.2
    ],
    "yaw": -0.45,
    "workSeat": {
      "pos": [
        -27.48,
        -13.37
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 硬體研發部辦公席"
    }
  },
  {
    "id": "demo_D039",
    "empId": "D039",
    "name": "鄭羽彤",
    "englishName": "Hannah",
    "deptCode": "8100",
    "deptName": "專案管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "pm",
    "title": "專案經理 PM",
    "dress": "smart_pm_vest",
    "top": "pmMistBlue",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "shoulder_lob",
    "glasses": "metal_thin",
    "prop": "gantt_and_coffee",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 霧藍知性襯衫・西裝褲・樂福鞋・甘特圖平板",
    "mode": "walk",
    "roomId": "2F_PM_OPEN",
    "zoneLabel": "2F PM 區 ↔ 2E 研發走廊",
    "greeting": "你好！我是 專案管理部 的 Hannah（鄭羽彤），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": -21.8,
        "z": -9.5,
        "pause": 2.8,
        "pauseAction": "nod"
      },
      {
        "x": -21.8,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -33.8,
        "z": -1.0,
        "pause": 2.0,
        "pauseAction": "nod"
      },
      {
        "x": -33.8,
        "z": -7.8,
        "pause": 3.0,
        "pauseAction": "nod"
      },
      {
        "x": -33.8,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -21.8,
        "z": -1.0,
        "pause": 0
      }
    ],
    "speed": 1.18,
    "workSeat": {
      "pos": [
        -24.09,
        -11.62
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 專案管理部辦公席"
    }
  },
  {
    "id": "demo_D040",
    "empId": "D040",
    "name": "簡廷宇",
    "englishName": "Marcus",
    "deptCode": "8100",
    "deptName": "專案管理部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "pm",
    "title": "專案經理 PM（5F 空間導覽領隊）",
    "dress": "smart_pm_vest",
    "top": "pmVestNavy",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "middle_part",
    "glasses": "metal_thin",
    "prop": "gantt_and_coffee",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 藏青知性背心・白襯衫・細框眼鏡・甘特圖＋咖啡",
    "mode": "walk",
    "roomId": "2C_BAR_LOUNGE",
    "zoneLabel": "2C 迎賓大廳 ↔ 2F PM 區 ↔ 2D",
    "greeting": "你好！我是 專案管理部 的 Marcus（簡廷宇），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": true,
    "waypoints": [
      {
        "x": -17.6,
        "z": 11.2,
        "pause": 3.2,
        "pauseAction": "wave"
      },
      {
        "x": -17.6,
        "z": 7.4,
        "pause": 2.0,
        "pauseAction": "nod"
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 1.8,
        "pauseAction": "nod"
      },
      {
        "x": -22.5,
        "z": -9.4,
        "pause": 3.0,
        "pauseAction": "nod"
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -33.6,
        "z": -1.0,
        "pause": 1.8,
        "pauseAction": "nod"
      },
      {
        "x": -33.6,
        "z": 5.4,
        "pause": 2.4,
        "pauseAction": "nod"
      },
      {
        "x": -33.6,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": -1.0,
        "pause": 0
      },
      {
        "x": -22.5,
        "z": 5.8,
        "pause": 0
      },
      {
        "x": -17.6,
        "z": 5.8,
        "pause": 0
      }
    ],
    "speed": 1.22,
    "workSeat": {
      "pos": [
        -22.39,
        -11.62
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 專案管理部辦公席"
    }
  },
  {
    "id": "demo_D041",
    "empId": "D041",
    "name": "朱柏翰",
    "englishName": "Albert",
    "deptCode": "8000",
    "deptName": "產品策略規劃總處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "exec",
    "title": "產品策略規劃總處主管",
    "dress": "formal_suit",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "oxford",
    "hairStyle": "side_part_exec",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👔 藏青正式西裝・領帶・金屬細框眼鏡・皮鞋",
    "mode": "sit_type",
    "roomId": "2D_DIRECTOR_OFFICE_55",
    "zoneLabel": "2D 產品策略主管室（5.5 坪）",
    "greeting": "你好！我是 產品策略規劃總處 的 Albert（朱柏翰），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -48.06,
      15.63
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -48.06,
        15.63
      ],
      "yaw": 1.571,
      "roomId": "2D_DIRECTOR_OFFICE_55",
      "zoneLabel": "2D 產品策略主管室（5.5 坪）"
    }
  },
  {
    "id": "demo_D042",
    "empId": "D042",
    "name": "鍾哲銘",
    "englishName": "Calvin",
    "deptCode": "5300",
    "deptName": "軟體品質保證部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體品質保證工程師",
    "dress": "sloppy_tee_shorts",
    "top": "techSlate",
    "bottom": "shortsCharcoal",
    "footwear": "black_slide",
    "hairStyle": "curly_short",
    "glasses": "black_frame",
    "prop": "laptop",
    "face": {
      "skin": 1,
      "hairCol": 1,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": true
    },
    "outfitLabel": "🩴 黑運動拖・寬鬆灰藍T・運動短褲・筆電",
    "mode": "walk",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體研發走廊 ↔ S/W Lab",
    "greeting": "你好！我是 軟體品質保證部 的 Calvin（鍾哲銘），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": -34.2,
        "z": -9.2,
        "pause": 3.0,
        "pauseAction": "nod"
      },
      {
        "x": -34.2,
        "z": -1.0,
        "pause": 1.8,
        "pauseAction": "nod"
      },
      {
        "x": -44.2,
        "z": -1.0,
        "pause": 2.6,
        "pauseAction": "nod"
      },
      {
        "x": -34.2,
        "z": -1.0,
        "pause": 0
      }
    ],
    "speed": 1.15,
    "workSeat": {
      "pos": [
        -42.775,
        -8.27
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體品保部辦公席"
    }
  },
  {
    "id": "demo_D043",
    "empId": "D043",
    "name": "游政霖",
    "englishName": "Edwin",
    "deptCode": "5000",
    "deptName": "研發處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "研發處工程師",
    "dress": "sloppy_tee_shorts",
    "top": "techBlack",
    "bottom": "shortsKhaki",
    "footwear": "flip_flop",
    "hairStyle": "messy_spikes",
    "glasses": "round_nerd",
    "prop": "none",
    "face": {
      "skin": 3,
      "hairCol": 0,
      "facialHair": "stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "calm",
      "tired": true
    },
    "outfitLabel": "🩴 人字夾腳拖・寬鬆印字黑T・卡其短褲",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體研發區",
    "greeting": "你好！我是 研發處 的 Edwin（游政霖），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -41.14,
      -10.77
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -41.14,
        -10.77
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體研發區"
    }
  },
  {
    "id": "demo_D044",
    "empId": "D044",
    "name": "謝昀臻",
    "englishName": "Lydia",
    "deptCode": "4100",
    "deptName": "硬體研發部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "engineer",
    "title": "硬體研發工程師",
    "dress": "sloppy_hoodie_pants",
    "top": "hoodieOlive",
    "bottom": "jeans",
    "footwear": "black_slide",
    "hairStyle": "messy_bun",
    "glasses": "black_frame",
    "prop": "devboard",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "🩴 黑運動拖・寬鬆軍綠帽T・隨性包頭・開發板",
    "mode": "stand_lab",
    "roomId": "2F_HW_LAB",
    "zoneLabel": "2F H/W 射頻實驗室",
    "greeting": "你好！我是 硬體研發部 的 Lydia（謝昀臻），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -30.3,
      -12.8
    ],
    "yaw": 0.35,
    "workSeat": {
      "pos": [
        -27.48,
        -11.62
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 硬體研發部辦公席"
    }
  },
  {
    "id": "demo_D045",
    "empId": "D045",
    "name": "郭若晴",
    "englishName": "Ruby",
    "deptCode": "2200",
    "deptName": "運籌管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "運籌管理部專員",
    "dress": "office_blouse",
    "top": "pmSage",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "high_ponytail",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 鼠尾草綠襯衫・深藍西裝褲・樂福鞋・高馬尾",
    "mode": "sit_type",
    "roomId": "2F_PM_OPEN",
    "zoneLabel": "2F 運籌與協作辦公區",
    "greeting": "你好！我是 運籌管理部 的 Ruby（郭若晴），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -16.98,
      -11.62
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -16.98,
        -11.62
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 運籌與協作辦公區"
    }
  },
  {
    "id": "demo_D046",
    "empId": "D046",
    "name": "洪語彤",
    "englishName": "Alice",
    "deptCode": "6400",
    "deptName": "資材部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "資材部資深專員",
    "dress": "office_blouse",
    "top": "pmVestNavy",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "high_ponytail",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 藏青知性背心・白襯衫・西裝褲・高馬尾",
    "mode": "sit_type",
    "roomId": "2F_MATERIALS_OPEN",
    "zoneLabel": "2F 資材部專屬區",
    "greeting": "你好！我是 資材部 的 Alice（洪語彤），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -16.51,
      -5.5
    ],
    "yaw": -0.0,
    "workSeat": {
      "pos": [
        -16.51,
        -5.5
      ],
      "yaw": -0.0,
      "roomId": "2F_MATERIALS_OPEN",
      "zoneLabel": "2F 資材部專屬區"
    }
  },
  {
    "id": "demo_D047",
    "empId": "D047",
    "name": "邱品妤",
    "englishName": "Bella",
    "deptCode": "2100",
    "deptName": "業務部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "sales",
    "title": "業務部專員",
    "dress": "formal_blazer_skirt",
    "top": "suitTaupe",
    "bottom": "black",
    "footwear": "heels",
    "hairStyle": "wavy_long",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 暖褐西裝外套・窄裙・高跟鞋・浪漫波浪長髮",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D 45° 蜂巢業務區",
    "greeting": "你好！我是 業務部 的 Bella（邱品妤），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -35.76,
      8.17
    ],
    "yaw": 2.356,
    "workSeat": {
      "pos": [
        -35.76,
        8.17
      ],
      "yaw": 2.356,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 45° 蜂巢業務區"
    }
  },
  {
    "id": "demo_D048",
    "empId": "D048",
    "name": "曾湘婷",
    "englishName": "Celine",
    "deptCode": "6400",
    "deptName": "資材部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "資材部專員",
    "dress": "office_skirt",
    "top": "pmOat",
    "bottom": "charcoal",
    "footwear": "loafer",
    "hairStyle": "wavy_long",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 燕麥雪紡上衣・深灰窄裙・樂福鞋・波浪長髮",
    "mode": "sit_type",
    "roomId": "2F_MATERIALS_OPEN",
    "zoneLabel": "2F 資材部專屬區",
    "greeting": "你好！我是 資材部 的 Celine（曾湘婷），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -19.38,
      -9.32
    ],
    "yaw": -1.571,
    "workSeat": {
      "pos": [
        -19.38,
        -9.32
      ],
      "yaw": -1.571,
      "roomId": "2F_MATERIALS_OPEN",
      "zoneLabel": "2F 資材部專屬區"
    },
    "freeWalk": {
      "waypoints": [
        {
          "x": -15.2,
          "z": -1.0,
          "pause": 2.6,
          "pauseAction": "nod"
        },
        {
          "x": -22.5,
          "z": -1.0,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -17.6,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -17.6,
          "z": 7.4,
          "pause": 2.4,
          "pauseAction": "wave"
        },
        {
          "x": -17.6,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": 5.8,
          "pause": 0
        },
        {
          "x": -22.5,
          "z": -1.0,
          "pause": 2.2,
          "pauseAction": "nod"
        }
      ],
      "speed": 1.1,
      "zoneLabel": "自由時間・西翼走廊散步"
    }
  },
  {
    "id": "demo_D049",
    "empId": "D049",
    "name": "廖語晨",
    "englishName": "Diana",
    "deptCode": "6400",
    "deptName": "資材部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "資材部專員",
    "dress": "office_blouse",
    "top": "pmMistBlue",
    "bottom": "charcoal",
    "footwear": "loafer",
    "hairStyle": "long_straight",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 霧藍俐落襯衫・炭灰寬褲・樂福鞋・長直髮",
    "mode": "sit_type",
    "roomId": "2F_MATERIALS_OPEN",
    "zoneLabel": "2F 資材部專屬區",
    "greeting": "你好！我是 資材部 的 Diana（廖語晨），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -19.38,
      -7.67
    ],
    "yaw": -1.571,
    "workSeat": {
      "pos": [
        -19.38,
        -7.67
      ],
      "yaw": -1.571,
      "roomId": "2F_MATERIALS_OPEN",
      "zoneLabel": "2F 資材部專屬區"
    }
  },
  {
    "id": "demo_D050",
    "empId": "D050",
    "name": "詹博宇",
    "englishName": "Harvey",
    "deptCode": "2300",
    "deptName": "客戶服務部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "staff",
    "title": "客戶服務專員",
    "dress": "business_casual",
    "top": "pmSage",
    "bottom": "charcoal",
    "footwear": "sneaker",
    "hairStyle": "middle_part",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 1,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👟 霧綠休閒襯衫・炭灰長褲・運動鞋",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D 客戶服務與支援區",
    "greeting": "你好！我是 客戶服務部 的 Harvey（詹博宇），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -40.01,
      7.82
    ],
    "yaw": 2.356,
    "workSeat": {
      "pos": [
        -40.01,
        7.82
      ],
      "yaw": 2.356,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 客戶服務與支援區"
    }
  },
  {
    "id": "demo_D051",
    "empId": "D051",
    "name": "賴欣妤",
    "englishName": "Fiona",
    "deptCode": "6100",
    "deptName": "財務部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "財務部專員",
    "dress": "office_skirt",
    "top": "pmIvory",
    "bottom": "charcoal",
    "footwear": "heels",
    "hairStyle": "long_straight",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 0,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👠 米白襯衫・炭灰百褶窄裙・低跟鞋・長直髮",
    "mode": "sit_type",
    "roomId": "2D_FINANCE_OPEN",
    "zoneLabel": "2D 財務部專屬區",
    "greeting": "你好！我是 財務部 的 Fiona（賴欣妤），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -35.2,
      16.74
    ],
    "yaw": -3.142,
    "workSeat": {
      "pos": [
        -35.2,
        16.74
      ],
      "yaw": -3.142,
      "roomId": "2D_FINANCE_OPEN",
      "zoneLabel": "2D 財務部專屬區"
    }
  },
  {
    "id": "demo_D052",
    "empId": "D052",
    "name": "周書涵",
    "englishName": "Grace",
    "deptCode": "6400",
    "deptName": "資材部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "資材部專員",
    "dress": "office_skirt",
    "top": "pmSage",
    "bottom": "khaki",
    "footwear": "loafer",
    "hairStyle": "messy_bun",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 霧綠針織衫・卡其及膝裙・樂福鞋・丸子頭",
    "mode": "sit_type",
    "roomId": "2F_MATERIALS_OPEN",
    "zoneLabel": "2F 資材部專屬區",
    "greeting": "你好！我是 資材部 的 Grace（周書涵），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -19.38,
      -6.02
    ],
    "yaw": -1.571,
    "workSeat": {
      "pos": [
        -19.38,
        -6.02
      ],
      "yaw": -1.571,
      "roomId": "2F_MATERIALS_OPEN",
      "zoneLabel": "2F 資材部專屬區"
    }
  },
  {
    "id": "demo_D053",
    "empId": "D053",
    "name": "葉苡柔",
    "englishName": "HannahB",
    "deptCode": "2200",
    "deptName": "運籌管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "運籌管理部專員",
    "dress": "office_skirt",
    "top": "pmOat",
    "bottom": "charcoal",
    "footwear": "loafer",
    "hairStyle": "long_straight",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 燕麥針織衫・過膝裙・樂福鞋・氣質長直髮",
    "mode": "sit_type",
    "roomId": "2F_PM_OPEN",
    "zoneLabel": "2F 運籌與協作辦公區",
    "greeting": "你好！我是 運籌管理部 的 HannahB（葉苡柔），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -18.69,
      -11.62
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -18.69,
        -11.62
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 運籌與協作辦公區"
    }
  },
  {
    "id": "demo_D054",
    "empId": "D054",
    "name": "胡家瑋",
    "englishName": "Jasper",
    "deptCode": "5200",
    "deptName": "軟體二部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體二部工程師",
    "dress": "sloppy_hoodie_shorts",
    "top": "hoodieNavy",
    "bottom": "shortsKhaki",
    "footwear": "blue_white_slipper",
    "hairStyle": "buzz_cut",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・深藍帽T・卡其短褲・平頭",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體二部工位",
    "greeting": "你好！我是 軟體二部 的 Jasper（胡家瑋），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -47.44,
      -10.77
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -47.44,
        -10.77
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體二部工位"
    }
  },
  {
    "id": "demo_D055",
    "empId": "D055",
    "name": "施俊宇",
    "englishName": "Keith",
    "deptCode": "5000",
    "deptName": "研發處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "研發處工程師",
    "dress": "sloppy_hoodie_pants",
    "top": "hoodieNavy",
    "bottom": "sweatpantsGrey",
    "footwear": "clog_slipper",
    "hairStyle": "curly_short",
    "glasses": "black_frame",
    "prop": "none",
    "face": {
      "skin": 2,
      "hairCol": 1,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": true
    },
    "outfitLabel": "🩴 洞洞拖鞋・寬鬆深藍帽T・棉褲",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體研發區",
    "greeting": "你好！我是 研發處 的 Keith（施俊宇），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -41.14,
      -12.52
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -41.14,
        -12.52
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體研發區"
    }
  },
  {
    "id": "demo_D056",
    "empId": "D056",
    "name": "蘇靖雯",
    "englishName": "Ivy",
    "deptCode": "6200",
    "deptName": "管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "管理部專員",
    "dress": "office_skirt",
    "top": "pmIvory",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "low_ponytail",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 溫婉白雪紡襯衫・過膝裙・樂福鞋・低馬尾",
    "mode": "stand_coffee",
    "roomId": "2C_BAR_LOUNGE",
    "zoneLabel": "2C 迎賓吧台與接待區",
    "greeting": "你好！我是 管理部 的 Ivy（蘇靖雯），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -14.8,
      7.1
    ],
    "yaw": 0.45,
    "workSeat": {
      "pos": [
        -33.2,
        16.74
      ],
      "yaw": -3.142,
      "roomId": "2D_ADMIN_OPEN",
      "zoneLabel": "2D 管理部辦公席"
    }
  },
  {
    "id": "demo_D057",
    "empId": "D057",
    "name": "莊子涵",
    "englishName": "Julia",
    "deptCode": "6400",
    "deptName": "資材部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "資材部專員",
    "dress": "office_blouse",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "pixie_short",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "gentle_smile",
      "tired": false
    },
    "outfitLabel": "👞 深藍俐落襯衫・西裝褲・平底樂福鞋・中性極短髮",
    "mode": "sit_type",
    "roomId": "2F_MATERIALS_OPEN",
    "zoneLabel": "2F 資材部專屬區",
    "greeting": "你好！我是 資材部 的 Julia（莊子涵），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -17.41,
      -9.2
    ],
    "yaw": -0.0,
    "workSeat": {
      "pos": [
        -17.41,
        -9.2
      ],
      "yaw": -0.0,
      "roomId": "2F_MATERIALS_OPEN",
      "zoneLabel": "2F 資材部專屬區"
    }
  },
  {
    "id": "demo_D058",
    "empId": "D058",
    "name": "沈彥霖",
    "englishName": "Martin",
    "deptCode": "5200",
    "deptName": "軟體二部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "軟體二部工程師",
    "dress": "sloppy_tee_pants",
    "top": "techBlack",
    "bottom": "sweatpantsGrey",
    "footwear": "clog_slipper",
    "hairStyle": "messy_spikes",
    "glasses": "round_nerd",
    "prop": "headphones",
    "face": {
      "skin": 0,
      "hairCol": 0,
      "facialHair": "light_stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "calm",
      "tired": true
    },
    "outfitLabel": "🩴 灰洞洞拖・寬鬆黑T・棉褲・頭戴耳機",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 軟體二部工位",
    "greeting": "你好！我是 軟體二部 的 Martin（沈彥霖），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -49.13,
      -10.77
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -49.13,
        -10.77
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 軟體二部工位"
    }
  },
  {
    "id": "demo_D059",
    "empId": "D059",
    "name": "呂映彤",
    "englishName": "Kira",
    "deptCode": "2100",
    "deptName": "業務部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "sales",
    "title": "業務部專員",
    "dress": "office_skirt",
    "top": "pmIvory",
    "bottom": "navy",
    "footwear": "heels",
    "hairStyle": "low_ponytail",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 象牙白雪紡襯衫・深藍及膝裙・跟鞋・低馬尾",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D 45° 蜂巢業務區",
    "greeting": "你好！我是 業務部 的 Kira（呂映彤），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -34.41,
      6.83
    ],
    "yaw": -0.785,
    "workSeat": {
      "pos": [
        -34.41,
        6.83
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 45° 蜂巢業務區"
    }
  },
  {
    "id": "demo_D060",
    "empId": "D060",
    "name": "江語希",
    "englishName": "Luna",
    "deptCode": "2200",
    "deptName": "運籌管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "運籌管理部專員",
    "dress": "office_blouse",
    "top": "pmMistBlue",
    "bottom": "charcoal",
    "footwear": "loafer",
    "hairStyle": "bob_cut",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 霧藍襯衫・寬褲・樂福鞋・知性鮑伯短髮",
    "mode": "sit_type",
    "roomId": "2F_PM_OPEN",
    "zoneLabel": "2F 運籌與協作辦公區",
    "greeting": "你好！我是 運籌管理部 的 Luna（江語希），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -20.38,
      -11.62
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -20.38,
        -11.62
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 運籌與協作辦公區"
    }
  },
  {
    "id": "demo_D061",
    "empId": "D061",
    "name": "盧冠瑋",
    "englishName": "Oliver",
    "deptCode": "8100",
    "deptName": "專案管理部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "pm",
    "title": "專案經理 PM",
    "dress": "smart_pm_vest",
    "top": "pmOat",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "curly_short",
    "glasses": "metal_thin",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 1,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 燕麥挺襯衫・藏青西裝褲・樂福鞋・微捲短髮",
    "mode": "sit_type",
    "roomId": "2F_PM_OPEN",
    "zoneLabel": "2F PM 開放辦公區",
    "greeting": "你好！我是 專案管理部 的 Oliver（盧冠瑋），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -22.39,
      -13.37
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -22.39,
        -13.37
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F PM 開放辦公區"
    }
  },
  {
    "id": "demo_D062",
    "empId": "D062",
    "name": "何采潔",
    "englishName": "Mina",
    "deptCode": "2100",
    "deptName": "業務部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "sales",
    "title": "業務部專員",
    "dress": "office_blouse",
    "top": "pmMistBlue",
    "bottom": "charcoal",
    "footwear": "loafer",
    "hairStyle": "shoulder_lob",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 1,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 霧藍都會襯衫・質感西裝褲・樂福鞋・鎖骨中長髮",
    "mode": "sit_type",
    "roomId": "2D_SALES_OPEN",
    "zoneLabel": "2D 45° 蜂巢業務區",
    "greeting": "你好！我是 業務部 的 Mina（何采潔），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -33.25,
      7.99
    ],
    "yaw": -0.785,
    "workSeat": {
      "pos": [
        -33.25,
        7.99
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 45° 蜂巢業務區"
    }
  },
  {
    "id": "demo_D063",
    "empId": "D063",
    "name": "蕭心瑜",
    "englishName": "Nina",
    "deptCode": "2200",
    "deptName": "運籌管理部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "運籌管理部專員",
    "dress": "office_blouse",
    "top": "pmIvory",
    "bottom": "khaki",
    "footwear": "sneaker",
    "hairStyle": "low_ponytail",
    "glasses": "none",
    "prop": "iced_coffee",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👟 米白針織開衫・卡其寬褲・小白鞋・低馬尾",
    "mode": "sit_chat",
    "roomId": "2C_BAR_LOUNGE",
    "zoneLabel": "2C 鼠尾草綠 U 型沙發",
    "greeting": "你好！我是 運籌管理部 的 Nina（蕭心瑜），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -12.7,
      9.75
    ],
    "yaw": 0.05,
    "workSeat": {
      "pos": [
        -35.91,
        11.43
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 運籌管理部辦公席"
    }
  },
  {
    "id": "demo_D064",
    "empId": "D064",
    "name": "梁育誠",
    "englishName": "Parker",
    "deptCode": "5000",
    "deptName": "研發處",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "研發處工程師",
    "dress": "sloppy_tee_pants",
    "top": "techOlive",
    "bottom": "jeans",
    "footwear": "blue_white_slipper",
    "hairStyle": "bedhead_shaggy",
    "glasses": "black_frame",
    "prop": "devboard",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "warm_smile",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・寬鬆橄欖科技T・牛仔褲・開發板",
    "mode": "stand_present",
    "roomId": "2E_SEMI_OPEN_MEETING",
    "zoneLabel": "2E 半開放式會議室（5.6 坪）",
    "greeting": "你好！我是 研發處 的 Parker（梁育誠），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -35.85,
      -4.65
    ],
    "yaw": -1.571,
    "workSeat": {
      "pos": [
        -38.73,
        -8.27
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 研發處辦公席"
    }
  },
  {
    "id": "demo_D065",
    "empId": "D065",
    "name": "羅羽晴",
    "englishName": "Olive",
    "deptCode": "6400",
    "deptName": "資材部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "資材部專員",
    "dress": "office_blouse",
    "top": "pmIvory",
    "bottom": "charcoal",
    "footwear": "sneaker",
    "hairStyle": "shoulder_lob",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👟 象牙白襯衫・炭灰寬褲・小白鞋・鎖骨中長髮",
    "mode": "walk",
    "roomId": "2B_RESERVED_SHELL",
    "zoneLabel": "東翼走廊 ↔ 2A/2B 預留空間",
    "greeting": "你好！我是 資材部 的 Olive（羅羽晴），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": 23.6,
        "z": -1.7,
        "pause": 2.2,
        "pauseAction": "nod"
      },
      {
        "x": 23.6,
        "z": 9.8,
        "pause": 3.0,
        "pauseAction": "nod"
      },
      {
        "x": 16.0,
        "z": 9.8,
        "pause": 3.0,
        "pauseAction": "wave"
      },
      {
        "x": 23.6,
        "z": 9.8,
        "pause": 0
      },
      {
        "x": 23.6,
        "z": -1.7,
        "pause": 0
      },
      {
        "x": 14.5,
        "z": -1.7,
        "pause": 2.2,
        "pauseAction": "nod"
      }
    ],
    "speed": 1.14,
    "workSeat": {
      "pos": [
        -19.38,
        -4.37
      ],
      "yaw": -1.571,
      "roomId": "2F_MATERIALS_OPEN",
      "zoneLabel": "2F 資材部辦公席"
    }
  },
  {
    "id": "demo_D066",
    "empId": "D066",
    "name": "高詩晴",
    "englishName": "Paige",
    "deptCode": "2100",
    "deptName": "業務部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "sales",
    "title": "業務部專員",
    "dress": "formal_blazer",
    "top": "suitNavy",
    "bottom": "navy",
    "footwear": "heels",
    "hairStyle": "bob_cut",
    "glasses": "none",
    "prop": "tablet",
    "face": {
      "skin": 0,
      "hairCol": 1,
      "facialHair": "none",
      "blush": true,
      "lip": "rose",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👠 俐落深藍商務套裝・鮑伯短髮・簡報平板",
    "mode": "walk",
    "roomId": "2C_SHOWROOM",
    "zoneLabel": "2C 迎賓展示廳 ↔ 吧台區",
    "greeting": "你好！我是 業務部 的 Paige（高詩晴），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "系統效能剛量測完，行動裝置也能維持流暢幀率。",
      "等等會議室簡報記得開 4K 導覽模式喔！"
    ],
    "isDefaultGuide": false,
    "waypoints": [
      {
        "x": -11.4,
        "z": 7.4,
        "pause": 3.2,
        "pauseAction": "wave"
      },
      {
        "x": -15.6,
        "z": 7.4,
        "pause": 2.4,
        "pauseAction": "coffee"
      },
      {
        "x": -17.6,
        "z": 10.6,
        "pause": 2.8,
        "pauseAction": "nod"
      },
      {
        "x": -17.6,
        "z": 7.4,
        "pause": 0
      }
    ],
    "speed": 1.14,
    "workSeat": {
      "pos": [
        -39.55,
        12.59
      ],
      "yaw": -0.785,
      "roomId": "2D_SALES_OPEN",
      "zoneLabel": "2D 蜂巢業務區"
    }
  },
  {
    "id": "demo_D067",
    "empId": "D067",
    "name": "趙家誠",
    "englishName": "Quentin",
    "deptCode": "4100",
    "deptName": "硬體研發部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "硬體研發工程師",
    "dress": "sloppy_tee_shorts",
    "top": "techNavy",
    "bottom": "shortsCharcoal",
    "footwear": "flip_flop",
    "hairStyle": "bedhead_shaggy",
    "glasses": "black_frame",
    "prop": "devboard",
    "face": {
      "skin": 1,
      "hairCol": 0,
      "facialHair": "none",
      "blush": false,
      "lip": "natural",
      "mouth": "smirk",
      "tired": true
    },
    "outfitLabel": "🩴 夾腳拖・寬鬆深藍印字T・運動短褲",
    "mode": "stand_lab",
    "roomId": "2F_HW_LAB",
    "zoneLabel": "2F H/W 射頻實驗室",
    "greeting": "你好！我是 硬體研發部 的 Quentin（趙家誠），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "交誼吧台的新豆子香氣很不錯！",
      "跨部門協作進度這週非常順利。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -30.2,
      -17.4
    ],
    "yaw": 1.4,
    "workSeat": {
      "pos": [
        -25.79,
        -13.37
      ],
      "yaw": 1.571,
      "roomId": "2F_PM_OPEN",
      "zoneLabel": "2F 硬體研發部辦公席"
    }
  },
  {
    "id": "demo_D068",
    "empId": "D068",
    "name": "柯宗諺",
    "englishName": "Roman",
    "deptCode": "6300",
    "deptName": "資訊部",
    "gender": "m",
    "genderLabel": "男",
    "rank": "engineer",
    "title": "資訊部 MIS 系統工程師",
    "dress": "sloppy_hoodie_pants",
    "top": "hoodieCharcoal",
    "bottom": "jeansDark",
    "footwear": "blue_white_slipper",
    "hairStyle": "bedhead_shaggy",
    "glasses": "black_frame",
    "prop": "laptop",
    "face": {
      "skin": 2,
      "hairCol": 0,
      "facialHair": "light_stubble",
      "blush": false,
      "lip": "natural",
      "mouth": "smirk",
      "tired": true
    },
    "outfitLabel": "🩴 藍白拖・深灰寬鬆帽T・牛仔褲・黑框眼鏡",
    "mode": "sit_type",
    "roomId": "2E_SW_OPEN",
    "zoneLabel": "2E 資訊部 MIS 席（鄰近機房）",
    "greeting": "你好！我是 資訊部 的 Roman（柯宗諺），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "今天的 3D 空間光影烘焙效果很自然呢！",
      "下午一起去交誼廳喝杯手沖咖啡吧。"
    ],
    "isDefaultGuide": false,
    "pos": [
      -49.13,
      -12.52
    ],
    "yaw": 1.571,
    "workSeat": {
      "pos": [
        -49.13,
        -12.52
      ],
      "yaw": 1.571,
      "roomId": "2E_SW_OPEN",
      "zoneLabel": "2E 資訊部 MIS 席（鄰近機房）"
    }
  },
  {
    "id": "demo_D069",
    "empId": "D069",
    "name": "潘采妍",
    "englishName": "Quinn",
    "deptCode": "6100",
    "deptName": "財務部",
    "gender": "f",
    "genderLabel": "女",
    "rank": "staff",
    "title": "財務部專員",
    "dress": "office_blouse",
    "top": "pmSage",
    "bottom": "navy",
    "footwear": "loafer",
    "hairStyle": "bob_cut",
    "glasses": "none",
    "prop": "none",
    "face": {
      "skin": 0,
      "hairCol": 2,
      "facialHair": "none",
      "blush": true,
      "lip": "coral",
      "mouth": "warm_smile",
      "tired": false
    },
    "outfitLabel": "👞 鼠尾草綠針織開衫・西裝褲・樂福鞋・鮑伯短髮",
    "mode": "sit_type",
    "roomId": "2D_FINANCE_OPEN",
    "zoneLabel": "2D 財務部專屬區",
    "greeting": "你好！我是 財務部 的 Quinn（潘采妍），歡迎參觀北歐風格 3D 互動辦公空間示範！",
    "peerLines": [
      "北歐白橡原木地坪讓整層辦公區明亮很多。",
      "剛把這個季度的專案里程碑整理好了！"
    ],
    "isDefaultGuide": false,
    "pos": [
      -35.2,
      18.2
    ],
    "yaw": -0.0,
    "workSeat": {
      "pos": [
        -35.2,
        18.2
      ],
      "yaw": -0.0,
      "roomId": "2D_FINANCE_OPEN",
      "zoneLabel": "2D 財務部專屬區"
    }
  }
];

export const EMPLOYEE_STATS = {
  total: EMPLOYEE_ROSTER.length,
  male: EMPLOYEE_ROSTER.filter((e) => e.gender === 'm').length,
  female: EMPLOYEE_ROSTER.filter((e) => e.gender === 'f').length,
  engineers: EMPLOYEE_ROSTER.filter((e) => e.rank === 'engineer').length,
  engineersInSlippers: EMPLOYEE_ROSTER.filter(
    (e) =>
      e.rank === 'engineer' &&
      ['blue_white_slipper', 'black_slide', 'flip_flop', 'clog_slipper'].includes(e.footwear)
  ).length,
  leadersFormal: EMPLOYEE_ROSTER.filter((e) => e.rank === 'exec' || e.rank === 'manager').length,
};

if (EMPLOYEE_STATS.total !== 69 || EMPLOYEE_STATS.male !== 41 || EMPLOYEE_STATS.female !== 28) {
  throw new Error(
    `[EmployeeRoster] 人數斷言失敗：total=${EMPLOYEE_STATS.total}, m=${EMPLOYEE_STATS.male}, f=${EMPLOYEE_STATS.female}`
  );
}
