const diagramExplorer = (() => {
  const routeLabels = {
    all: 'Tất cả',
    tx: 'Đường phát (TX)',
    rx: 'Đường thu (RX)',
    control: 'Điều khiển',
    clock: 'Xung nhịp và LO',
    usb: 'Dữ liệu USB'
  };

  const io = (route, input, output, from, to) => ({ route, input, output, from, to });
  const part = (id, name, role, box, purpose, paths, note) => ({ id, name, role, box, purpose, paths, note });

  // Tọa độ các vùng chọn theo đơn vị pixel trên ảnh RADAR_V6.jpg (1495 × 1041).
  const parts = [
    part('fpga', 'XC7A50T', 'FPGA · U42', [45, 139, 120, 320],
      'Tạo mẫu số cho đường phát, thu và xử lý mẫu ADC trên đường thu, đồng thời trao đổi lệnh và dữ liệu với MCU và máy tính.', [
        io('tx', 'Cấu hình phát từ hệ điều khiển và xung nhịp tham chiếu.', 'Mã mẫu dạng sóng trên bus DAC song song 8 bit.', 'mcu', 'dac'),
        io('rx', 'Mẫu ADC song song 8 bit dạng LVDS và xung DCO từ AD9484.', 'Dữ liệu số đã xử lý để đóng gói và gửi về máy tính.', 'adc', 'ft601'),
        io('control', 'Lệnh cấu hình và đồng bộ từ STM32.', 'Trạng thái cho MCU và tín hiệu điều khiển các khối trên bo.', 'mcu'),
        io('clock', 'Xung tham chiếu 100 MHz cùng các đường xung liên quan tới ADC/DAC như trên hình.', 'Các miền xung nhịp nội bộ và tín hiệu đồng bộ xử lý.', 'clock'),
        io('usb', 'Lệnh máy tính đi vào qua cầu USB.', 'Khung dữ liệu số và trạng thái đi ra cầu USB.', 'ft601', 'ft601')
      ]),
    part('dac', 'AD9708', 'Bộ chuyển đổi D/A · U3', [220, 159, 108, 60],
      'Biến chuỗi mẫu số do FPGA tạo thành dòng điện tương tự vi sai để đưa sang khâu lọc và trộn tần.', [
        io('tx', 'Mã số song song 8 bit từ FPGA và xung chuyển đổi.', 'Dòng tương tự vi sai IOUTA/IOUTB, mang dạng sóng phát trước khi nâng tần.', 'fpga', 'tx-lpf'),
        io('clock', 'Xung 120 MHz CMOS theo nhánh To DAC trên hình.', 'Định thời chuyển đổi của DAC.', 'clock')
      ]),
    part('tx-lpf', 'LPF phát', 'Bộ lọc thông thấp', [349, 179, 46, 20],
      'Lọc tái tạo dạng sóng sau DAC, suy giảm thành phần tần số cao ngoài dải trước bộ trộn phát.', [
        io('tx', 'Tín hiệu tương tự từ đầu ra DAC.', 'Tín hiệu tương tự đã lọc để đưa vào cổng IF của bộ trộn phát.', 'dac', 'tx-mixer')
      ]),
    part('tx-mixer', 'LTC5552', 'Bộ trộn nâng tần TX · U5', [415, 159, 60, 60],
      'Trộn dạng sóng tương tự với dao động nội TX để dịch tín hiệu lên dải RF.', [
        io('tx', 'Tín hiệu tương tự đã lọc vào cổng IF và dao động nội vào cổng LO.', 'Tín hiệu RF ở cổng RF_TX, gồm các thành phần do phép trộn tạo ra.', 'tx-lpf', 'tx-bpf'),
        io('clock', 'Dao động nội TX từ ADF4382 trên hình, đi qua balun và bộ suy hao.', 'Thành phần LO được dùng để đổi tần trong IC.', 'tx-pad')
      ]),
    part('tx-bpf', 'BPF phát', 'Bộ lọc thông dải RF', [493, 179, 46, 20],
      'Chọn dải RF phát cần đi tiếp và suy giảm các thành phần ngoài dải ở đầu ra bộ trộn.', [
        io('tx', 'RF sau khi trộn nâng tần.', 'RF trong dải phát đưa tới công tắc chọn đường thu/phát.', 'tx-mixer', 'switch')
      ]),
    part('switch', 'M3SWA2-34DR+', 'Công tắc chọn thu/phát RF', [708, 238, 96, 36],
      'Nối cổng RF chung với nhánh phát hoặc nhánh thu theo trạng thái điều khiển.', [
        io('tx', 'RF đã lọc từ BPF phát.', 'RF đi sang bộ chia công suất và các kênh phát.', 'tx-bpf', 'combiner'),
        io('rx', 'RF thu từ cổng chung của bộ chia/gộp công suất.', 'RF thu đi vào BPF thu.', 'combiner', 'rx-bpf'),
        io('control', 'Mức logic M3S_VCTRL chọn thu hoặc phát.', 'Trạng thái kết nối giữa nhánh TX hoặc RX và cổng RF chung.', 'fpga')
      ], 'Sơ đồ chính dùng tín hiệu M3S_VCTRL nối với FPGA U42 để điều khiển công tắc.'),
    part('combiner', 'EP4RKU+', 'Bộ chia/gộp công suất RF · U16', [847, 219, 33, 75],
      'Chia một nhánh RF thành bốn nhánh khi phát và gộp bốn nhánh RF về cổng chung khi thu.', [
        io('tx', 'RF phát từ cổng chung RF_IO.', 'Bốn nhánh RF_IO_1 đến RF_IO_4 vào các khối ADAR1000.', 'switch', 'adar-1'),
        io('rx', 'Bốn nhánh RF đã được các ADAR1000 xử lý.', 'Một đường RF thu tại cổng chung RF_IO.', 'adar-1', 'switch')
      ]),
    ...Array.from({ length: 4 }, (_, index) => {
      const number = index + 1;
      return part(`adar-${number}`, 'ADAR1000', `Điều khiển pha và biên độ · ADAR${number}_`,
        [928, [111, 189, 265, 339][index], 33, 75],
        'Điều chỉnh pha và biên độ cho bốn kênh RF. IC phân phối tín hiệu khi phát và gộp tín hiệu các kênh khi thu.', [
          io('tx', 'Một nhánh RF phát từ bộ chia EP4RKU+.', 'RF phát đã điều chỉnh pha và biên độ đi tới bốn kênh ADTR1107.', 'combiner', number === 1 ? 'adtr-1' : undefined),
          io('rx', 'RF thu từ các kênh ADTR1107 tương ứng.', 'RF thu đã gộp theo nhóm đi về EP4RKU+.', number === 1 ? 'adtr-1' : undefined, 'combiner'),
          io('control', 'Cấu hình SPI và tín hiệu chọn chế độ.', 'Thiết lập pha, biên độ và đường RF của các kênh.', 'mcu')
        ]);
    }),
    ...Array.from({ length: 4 }, (_, index) => {
      const number = index + 1;
      return part(`adtr-${number}`, 'ADTR1107', `Khối thu/phát RF · Hàng ${number} trên hình`, [997, 90 + index * 30, 50, 30],
        'Tích hợp chuyển mạch thu/phát, khuếch đại nhiễu thấp ở nhánh thu và khuếch đại công suất ở nhánh phát cho một kênh ăng-ten.', [
          io('tx', 'RF phát của một kênh từ ADAR1000.', 'RF phát đã khuếch đại đi tiếp tới nhánh phát, có thể qua PA ngoài tùy cấu hình.', 'adar-1', `pa-${number}`),
          io('rx', 'RF thu từ nhánh ăng-ten.', 'RF thu đã khuếch đại nhiễu thấp về ADAR1000.', 'antenna', 'adar-1'),
          io('control', 'Tín hiệu chọn thu/phát và phân cực từ mạch điều khiển kênh.', 'Trạng thái hoạt động của đường RF trong kênh.', 'adar-1')
        ], 'Hình vẽ minh họa bốn hàng trong nhóm 16 kênh. Số hàng dùng để định vị trên hình.');
    }),
    ...Array.from({ length: 4 }, (_, index) => {
      const number = index + 1;
      return part(`pa-${number}`, 'QPA2862', `Bộ khuếch đại công suất ngoài · Hàng ${number} trên hình`, [1118, 90 + index * 30, 80, 30],
        'Tăng công suất RF của nhánh phát trước ăng-ten ở cấu hình có bo PA ngoài.', [
          io('tx', 'RF phát đã qua ADTR1107.', 'RF phát ở mức công suất cao hơn đi tới nhánh ăng-ten.', `adtr-${number}`, 'antenna')
        ], 'Bản vẽ RADAR_V6 ghi QPA2862. Sơ đồ bo PA và README trong kho dùng QPA2962 cho cấu hình có PA ngoài.');
    }),
    part('antenna', 'Mảng ăng-ten', 'Điểm cuối TX và đầu nguồn RX', [1265, 20, 225, 385],
      'Ghép các kênh RF với không gian. Hình minh họa các phương án mảng và ống dẫn sóng của dự án.', [
        io('tx', 'RF phát từ nhánh công suất của từng kênh.', 'Sóng điện từ phát ra môi trường.', 'pa-1'),
        io('rx', 'Sóng điện từ đến mảng ăng-ten.', 'RF thu đưa vào nhánh RX của Front-end ADTR1107.', undefined, 'adtr-1')
      ], 'PA ngoài nằm trên đường phát; khi theo dõi đường thu, đi từ ăng-ten vào nhánh RX.'),
    part('rx-bpf', 'BPF thu', 'Bộ lọc thông dải RF', [538, 369, 26, 20],
      'Chọn dải RF thu trước bộ trộn hạ tần và suy giảm tín hiệu ngoài dải.', [
        io('rx', 'RF thu từ công tắc M3SWA2-34DR+.', 'RF thu trong dải tới cổng RF của bộ trộn RX.', 'switch', 'rx-mixer')
      ]),
    part('rx-mixer', 'LTC5552', 'Bộ trộn hạ tần RX · U13', [461, 349, 60, 60],
      'Trộn RF thu với dao động nội RX để đưa tín hiệu xuống tần số trung gian IF.', [
        io('rx', 'RF thu đã lọc tại cổng RF và tín hiệu LO RX tại cổng LO.', 'Tín hiệu IF vi sai MIX_RX_P/MIX_RX_N.', 'rx-bpf', 'rx-if-lpf'),
        io('clock', 'Dao động nội RX đi qua balun và bộ suy hao từ bo tổng hợp tần số.', 'Thành phần LO dùng cho phép đổi tần.', 'rx-pad')
      ]),
    part('rx-if-lpf', 'LPF sau bộ trộn', 'Lọc thông thấp trên đường IF', [420, 369, 26, 20],
      'Lọc các thành phần tần số cao không cần thiết sau khi hạ tần.', [
        io('rx', 'IF vi sai sau bộ trộn LTC5552.', 'IF vi sai đã lọc đưa vào tầng khuếch đại AD8352.', 'rx-mixer', 'rx-amp')
      ]),
    part('rx-amp', 'AD8352', 'Khuếch đại IF vi sai · U8 và U4 trên bo', [309, 351, 54, 40],
      'Điều hòa và khuếch đại tín hiệu IF vi sai để đưa mức tín hiệu vào vùng làm việc của ADC. Hình rút gọn hai tầng khuếch đại trên bo thành một khối.', [
        io('rx', 'Tín hiệu IF vi sai từ tầng lọc sau mixer, đi vào U8 rồi U4.', 'IF vi sai đã được điều hòa mức, đi tiếp tới đầu vào ADC qua mạch lọc.', 'rx-if-lpf', 'adc-lpf')
      ]),
    part('adc-lpf', 'LPF trước ADC', 'Bộ lọc đầu vào lấy mẫu', [267, 369, 32, 20],
      'Giới hạn dải tín hiệu tương tự trước khi lấy mẫu để giảm thành phần ngoài dải và ảnh phổ.', [
        io('rx', 'IF vi sai từ AD8352.', 'IF vi sai đi vào AD9484.', 'rx-amp', 'adc')
      ]),
    part('adc', 'AD9484', 'Bộ chuyển đổi A/D · U1', [181, 349, 90, 60],
      'Lấy mẫu tín hiệu IF tương tự và lượng tử hóa thành dữ liệu số để FPGA xử lý.', [
        io('rx', 'IF tương tự đọc ở cặp đầu vào vi sai, sau tầng AD8352 và bộ lọc đầu vào.', 'Mẫu số song song 8 bit qua LVDS cùng xung DCO để FPGA chốt dữ liệu.', 'adc-lpf', 'fpga'),
        io('clock', 'Xung lấy mẫu LVDS 400 MHz theo nhánh To ADC trên hình.', 'Xung DCO đi kèm các mẫu số về FPGA.', 'clock', 'fpga')
      ]),
    part('mcu', 'STM32F746ZGT7', 'Vi điều khiển · U2', [267, 455, 105, 60],
      'Điều phối cấu hình hệ thống, trình tự cấp nguồn và giao tiếp với các khối RF, xung nhịp và FPGA.', [
        io('control', 'Lệnh điều khiển và trạng thái đọc lại từ thiết bị ngoại vi.', 'SPI, GPIO và tín hiệu đồng bộ dùng để cấu hình khối pha, LO và các phân hệ liên quan.', undefined, 'adar-1'),
        io('clock', 'Thông tin báo trạng thái từ các IC xung nhịp và tổng hợp tần số.', 'Tín hiệu cấu hình và đồng bộ gửi đến bo tạo xung và LO.', undefined, 'clock')
      ]),
    part('ft601', 'FT601', 'Cầu USB 3.0 trên sơ đồ tham khảo', [47, 480, 120, 60],
      'Trao đổi dữ liệu số hai chiều giữa FPGA và máy tính qua USB. Bo có FT601 dùng giao diện FIFO 32 bit phía FPGA.', [
        io('usb', 'Dữ liệu từ bus FIFO của FPGA hoặc lệnh USB từ máy tính.', 'Khung USB 3.0 gửi đến máy tính hoặc lệnh số FIFO gửi về FPGA.', 'fpga', 'pc')
      ], 'Hình ghi FT601. Bo sản xuất 50T theo tài liệu hiện tại dùng FT2232H (USB 2.0, FIFO 8 bit).'),
    part('pc', 'USB tới máy tính', 'Đầu cuối của luồng dữ liệu', [91, 543, 30, 57],
      'Máy tính nhận khung kết quả từ mạch và gửi lại lệnh cấu hình hoặc yêu cầu dữ liệu.', [
        io('usb', 'Gói dữ liệu kết quả và trạng thái từ cầu USB.', 'Lệnh điều khiển USB gửi trở lại hệ thống.', 'ft601', 'ft601')
      ]),
    part('ocxo', 'OCXO ECOC-2522', 'Nguồn xung tham chiếu có ổn nhiệt', [0, 675, 150, 50],
      'Nguồn tham chiếu tần số ổn định cho mạch tạo và phân phối xung nhịp.', [
        io('clock', 'Nguồn cấp cho khối dao động ổn nhiệt.', 'Xung tham chiếu 10 MHz theo nhãn trên hình tới AD9523.', undefined, 'clock')
      ], 'Tần số nêu ở đây là nhãn của bản RADAR_V6.'),
    part('xo', 'XO CCHD-957', 'Nguồn dao động cố định', [0, 743, 150, 50],
      'Cung cấp một nguồn tham chiếu xung nhịp riêng cho mạch tổng hợp.', [
        io('clock', 'Nguồn cấp cho bộ dao động.', 'Xung 100 MHz theo nhãn trên hình tới AD9523.', undefined, 'clock')
      ]),
    part('vcxo', 'VCXO CVHD-950', 'Nguồn dao động điều khiển bằng điện áp', [0, 811, 150, 50],
      'Cấp xung dao động có thể điều chỉnh theo điện áp để phục vụ vòng đồng bộ xung nhịp.', [
        io('clock', 'Nguồn cấp và điện áp điều khiển tần số.', 'Xung 100 MHz theo nhãn trên hình tới AD9523.', undefined, 'clock')
      ]),
    part('clock', 'AD9523', 'Tạo và phân phối xung nhịp · IC1', [181, 670, 105, 60],
      'Dùng các nguồn tham chiếu để tạo và phân phối xung nhịp đồng bộ cho các khối số và bộ tổng hợp LO.', [
        io('clock', 'Xung tham chiếu từ OCXO, XO hoặc VCXO theo cấu hình và tín hiệu đồng bộ.', 'Trên hình: 120 MHz CMOS cho DAC, 400 MHz LVDS cho ADC, 100 MHz CMOS cho FPGA, tham chiếu 300 MHz LVDS và đồng bộ 5 MHz LVDS cho các bộ LO.', undefined, 'lo-tx'),
        io('control', 'Lệnh cấu hình, đồng bộ và lựa chọn tham chiếu từ STM32.', 'Trạng thái mạch xung nhịp để MCU theo dõi.', 'mcu', 'mcu')
      ], 'Các tần số và loại ngõ ra ở đây bám theo bản vẽ RADAR_V6.'),
    part('lo-tx', 'ADF4382', 'Bộ tổng hợp dao động nội TX', [330, 624, 90, 90],
      'Tạo dao động nội dùng cho bộ trộn bên phát. Hình chú thích LO TX ở 10.5 GHz.', [
        io('clock', 'Xung tham chiếu và tín hiệu đồng bộ từ AD9523, cùng cấu hình từ MCU.', 'LO TX dạng vi sai đi qua balun và suy hao trước khi đến LTC5552 phát.', 'clock', 'tx-balun'),
        io('control', 'Cấu hình SPI và tín hiệu đồng bộ từ MCU.', 'Trạng thái khóa để MCU theo dõi.', 'mcu', 'mcu')
      ], 'Bản vẽ ghi ADF4382. Bo tổng hợp tần số liệt kê ADF4382A, với U1 ở nhánh TX.'),
    part('tx-balun', 'MTX2-143+', 'Balun trên đường LO phát', [476, 646, 79, 46],
      'Chuyển tín hiệu dao động nội từ vi sai sang đơn đầu cho cổng LO của bộ trộn.', [
        io('clock', 'LO TX vi sai từ bộ tổng hợp tần số.', 'LO TX đơn đầu đi tới bộ suy hao.', 'lo-tx', 'tx-pad')
      ]),
    part('tx-pad', 'ATS1005-3DB-FD-T05', 'Bộ suy hao trên đường LO phát', [575, 646, 125, 46],
      'Giảm mức LO trước khi đưa vào bộ trộn phát. Bản vẽ ghi mức suy hao 3 dB.', [
        io('clock', 'LO TX đơn đầu sau balun.', 'LO TX đã giảm mức tại cổng LO của LTC5552 phát.', 'tx-balun', 'tx-mixer')
      ]),
    part('lo-rx', 'ADF4382', 'Bộ tổng hợp dao động nội RX', [330, 717, 90, 90],
      'Tạo dao động nội cho bộ trộn thu. Bản vẽ ghi 10.5 GHz ± IF để biểu diễn quan hệ giữa LO thu và tần số trung gian.', [
        io('clock', 'Xung tham chiếu và tín hiệu đồng bộ từ AD9523, cùng cấu hình từ MCU.', 'LO RX dạng vi sai đi qua balun và suy hao trước khi đến LTC5552 thu.', 'clock', 'rx-balun'),
        io('control', 'Cấu hình SPI và tín hiệu đồng bộ từ MCU.', 'Trạng thái khóa để MCU theo dõi.', 'mcu', 'mcu')
      ], 'Bản vẽ ghi ADF4382. Bo tổng hợp tần số liệt kê ADF4382A, với U6 ở nhánh RX.'),
    part('rx-balun', 'MTX2-143+', 'Balun trên đường LO thu', [474, 745, 79, 46],
      'Chuyển dao động nội RX từ vi sai sang đơn đầu để cấp cho đường LO thu.', [
        io('clock', 'LO RX vi sai từ bộ tổng hợp tần số.', 'LO RX đơn đầu đi tới bộ suy hao.', 'lo-rx', 'rx-pad')
      ]),
    part('rx-pad', 'ATS1005-3DB-FD-T05', 'Bộ suy hao trên đường LO thu', [572, 745, 125, 46],
      'Giảm mức LO trước khi đưa vào bộ trộn thu. Bản vẽ ghi mức suy hao 3 dB.', [
        io('clock', 'LO RX đơn đầu sau balun.', 'LO RX đã giảm mức tại cổng LO của LTC5552 thu.', 'rx-balun', 'rx-mixer')
      ])
  ];

  const sequences = {
    tx: ['fpga', 'dac', 'tx-lpf', 'tx-mixer', 'tx-bpf', 'switch', 'combiner', 'adar-1', 'adtr-1', 'pa-1', 'antenna'],
    rx: ['antenna', 'adtr-1', 'adar-1', 'combiner', 'switch', 'rx-bpf', 'rx-mixer', 'rx-if-lpf', 'rx-amp', 'adc-lpf', 'adc', 'fpga'],
    usb: ['fpga', 'ft601', 'pc']
  };

  const initialParts = { all: 'adc', tx: 'dac', rx: 'adc', control: 'mcu', clock: 'clock', usb: 'ft601' };

  return { parts, routeLabels, sequences, initialParts };
})();
