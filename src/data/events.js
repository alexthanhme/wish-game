TW.data.events = [
  {
    "id": "gio-ma",
    "cond": {
      "dayMin": 3
    },
    "weight": 1,
    "text": "Mai giỗ má. Ông dành ít xu mua lễ nghe.",
    "choices": [
      {
        "label": "Mua lễ",
        "coin": -10,
        "love": 5,
        "flag": "le"
      },
      {
        "label": "Thắp nhang ở nhà",
        "coin": 0,
        "love": -3
      }
    ]
  },
  {
    "id": "luoc",
    "cond": {
      "dayMin": 2,
      "flag": "cauBay"
    },
    "weight": 20,
    "text": "Cậu Bảy để quên lược bạc. Nhã cài lên tóc, chờ ông nói.",
    "choices": [
      {
        "label": "Cùng đem trả lược",
        "coin": 0,
        "love": 4,
        "flag": "traLuoc"
      },
      {
        "label": "Để mai tính",
        "coin": 0,
        "love": -8,
        "flag": "giuLuoc"
      }
    ]
  },
  {
    "id": "kieu",
    "cond": {
      "dayMin": 4,
      "flag": "giuLuoc"
    },
    "weight": 30,
    "text": "Kiệu đỏ đợi ngoài ngõ. Nhã hỏi ông có cùng ra bến không.",
    "choices": [
      {
        "label": "Đi cùng Nhã",
        "coin": 0,
        "love": 5,
        "flag": "traLuoc"
      },
      {
        "label": "Mặc kệ kiệu chờ",
        "coin": 0,
        "love": -8,
        "ending": "theo-cau-bay"
      }
    ]
  },
  {
    "id": "mai-dot",
    "cond": {
      "dayMin": 2
    },
    "weight": 1,
    "text": "Nước nhỏ từ mái xuống đúng chỗ ông nằm.",
    "choices": [
      {
        "label": "Thay tấm lá",
        "coin": -6,
        "love": 6
      },
      {
        "label": "Dời giường",
        "coin": 0,
        "love": -3
      }
    ]
  },
  {
    "id": "gao",
    "cond": {
      "dayMin": 2
    },
    "weight": 1,
    "text": "Nhà bên xin bát gạo. Nhã đã cầm sẵn cái lon.",
    "choices": [
      {
        "label": "Đong đầy lon",
        "coin": -3,
        "love": 3
      },
      {
        "label": "Chia nửa bát",
        "coin": 0,
        "love": 1
      }
    ]
  },
  {
    "id": "cho",
    "cond": {
      "dayMin": 3
    },
    "weight": 1,
    "text": "Chợ phiên có son mới. Nhã ngắm mãi chiếc ví của ông.",
    "choices": [
      {
        "label": "Mua son",
        "coin": -5,
        "love": 6
      },
      {
        "label": "Tết hoa cài tóc",
        "coin": 0,
        "love": 2
      }
    ]
  },
  {
    "id": "om",
    "cond": {
      "dayMin": 4
    },
    "weight": 1,
    "text": "Nhã ho khẽ. Nồi cháo còn thiếu một tay khuấy.",
    "choices": [
      {
        "label": "Sắc thuốc",
        "coin": -7,
        "love": 10
      },
      {
        "label": "Ngồi khuấy cháo",
        "coin": 0,
        "love": 3
      }
    ]
  },
  {
    "id": "guong",
    "cond": {
      "dayMin": 4
    },
    "weight": 1,
    "text": "Gương nứt đôi. Nhã hỏi ông thích Nhã bên nào.",
    "choices": [
      {
        "label": "Thích cả hai",
        "coin": 0,
        "love": 4
      },
      {
        "label": "Mua gương khác",
        "coin": -6,
        "love": 8
      }
    ]
  },
  {
    "id": "lai-buon",
    "cond": {
      "dayMin": 6,
      "loveMax": 45
    },
    "weight": 1,
    "text": "Ghe buôn sắp nhổ neo. Nhã vẫn còn đứng trên ván cầu.",
    "choices": [
      {
        "label": "Đưa tay đón vợ",
        "coin": 0,
        "love": 5
      },
      {
        "label": "Quay về một mình",
        "coin": 0,
        "love": 0,
        "ending": "lai-buon"
      }
    ]
  },
  {
    "id": "dinh",
    "cond": {
      "dayMin": 12,
      "houseMin": 3,
      "loveMax": 60
    },
    "weight": 1,
    "text": "Dinh thự có mười phòng. Nhã đã dọn vali sang phòng cuối.",
    "choices": [
      {
        "label": "Ăn khuya cùng Nhã",
        "coin": -4,
        "love": 6
      },
      {
        "label": "Đóng cửa phòng",
        "coin": 0,
        "love": 0,
        "ending": "dinh-vang"
      }
    ]
  },
  {
    "id": "meo-an",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Mèo chừa lại cái đuôi. Nó bảo phần đó của ông.",
    "loss": {
      "coin": 0,
      "fish": 1,
      "heavy": false
    },
    "choices": []
  },
  {
    "id": "thue",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Phạt đậu thúng sai chỗ. Cọc neo cũng có địa chỉ!",
    "loss": {
      "coin": 4,
      "fish": 0,
      "heavy": true
    },
    "choices": [
      {
        "label": "Nộp phạt"
      },
      {
        "label": "Cãi lý (50%)",
        "appeal": true
      }
    ]
  },
  {
    "id": "dien",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Hóa đơn điện tới. Cái quạt còn quay chậm vì sốc.",
    "loss": {
      "coin": 3,
      "fish": 0,
      "heavy": true
    },
    "choices": []
  },
  {
    "id": "dot",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Mái dột đúng chỗ hũ tiền. Thợ lợp lấy công tại chỗ.",
    "loss": {
      "coin": 4,
      "fish": 0,
      "heavy": true
    },
    "choices": []
  },
  {
    "id": "luoi",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Chuột gặm lưới thành cửa đôi. Lại phải mua dây.",
    "loss": {
      "coin": 2,
      "fish": 0,
      "heavy": false
    },
    "choices": []
  },
  {
    "id": "chuoi-mat",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Trộm hái buồng chuối, để lại lời chúc ngon miệng.",
    "loss": {
      "coin": 2,
      "fish": 0,
      "heavy": false
    },
    "choices": []
  },
  {
    "id": "chum",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Tụi nhỏ đá banh bể chum. Trái banh vẫn lành.",
    "loss": {
      "coin": 3,
      "fish": 0,
      "heavy": true
    },
    "choices": []
  },
  {
    "id": "tien-roi",
    "tag": "xui",
    "weight": 1,
    "cond": {
      "dayMin": 1
    },
    "text": "Nhã đánh rơi tiền chợ. Tìm được mỗi nút áo.",
    "loss": {
      "coin": 2,
      "fish": 0,
      "heavy": false
    },
    "choices": []
  }
];
