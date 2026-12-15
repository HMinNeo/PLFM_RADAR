const signalLabModel = (() => {
  const boardLabels = {
    'Main Board': 'Bo mạch chính',
    'Frequency Synthesizer Board': 'Bo tổng hợp tần số'
  };

  const parts = {
    frontend: {
      name: 'ADTR1107', role: 'Khối thu/phát RF', shortRole: 'Thu/phát RF', board: 'Main Board',
      refs: Array.from({ length: 16 }, (_, index) => `ADTR1107_${index + 1}`),
      description: 'Nằm ở đầu mỗi kênh ăng-ten. IC tích hợp công tắc thu/phát, bộ khuếch đại nhiễu thấp cho đường thu và bộ khuếch đại công suất cho đường phát.',
      control: 'Nhận tín hiệu chọn chế độ thu/phát và tín hiệu phân cực từ khối điều khiển RF.'
    },
    beamformer: {
      name: 'ADAR1000', role: 'Điều chỉnh pha và biên độ', shortRole: 'Điều chỉnh pha', board: 'Main Board',
      refs: ['ADAR1_', 'ADAR2_', 'ADAR3_', 'ADAR4_'],
      description: 'Mỗi IC phục vụ bốn kênh RF. IC điều chỉnh pha và biên độ từng kênh, kết hợp các kênh khi thu và phân phối tín hiệu khi phát.',
      control: 'SPI và tín hiệu chuyển chế độ thu/phát.'
    },
    mixer: {
      name: 'LTC5552', role: 'Bộ trộn tần số', board: 'Main Board', refs: ['U13', 'U5'],
      description: 'Trộn tín hiệu với bộ dao động nội (LO) để đổi dải tần. U13 hạ tần trên đường thu, U5 nâng tần trên đường phát.',
      control: 'Tín hiệu cho phép trộn từ FPGA và tín hiệu LO từ bo tổng hợp tần số.'
    },
    amplifier: {
      name: 'AD8352', role: 'Khuếch đại vi sai', board: 'Main Board', refs: ['U8', 'U4'],
      description: 'Hai tầng khuếch đại vi sai trên đường IF thu. U8 nhận IF từ bộ trộn U13, sau đó U4 điều hòa mức tín hiệu đưa đến đầu vào ADC U1.',
      control: 'Chân ENB được nối nguồn trên sơ đồ bo chính.'
    },
    adc: {
      name: 'AD9484', role: 'Bộ chuyển đổi A/D', shortRole: 'ADC tốc độ cao', board: 'Main Board', refs: ['U1'],
      description: 'Lấy mẫu tín hiệu IF vi sai và lượng tử hóa thành mã 8 bit. FPGA nhận dữ liệu vi sai LVDS cùng xung đồng hồ dữ liệu DCO.',
      control: 'Xung nhịp lấy mẫu và chân ADC_PWRD.'
    },
    fpga: {
      name: 'XC7A50T', role: 'FPGA xử lý tín hiệu', shortRole: 'Xử lý số', board: 'Main Board', refs: ['U42'],
      description: 'Xử lý mẫu số trên đường thu và phát mẫu số cho DAC trên đường phát. Kết quả thu được đóng khung để chuyển qua giao diện USB.',
      control: 'Xung nhịp, tín hiệu đồng bộ và lệnh từ hệ thống điều khiển.'
    },
    usb: {
      name: 'FT2232H', role: 'Cầu FIFO / USB 2.0', shortRole: 'Cầu USB', board: 'Main Board', refs: ['U6'],
      description: 'Nối bus FIFO 8 bit của FPGA với cổng USB 2.0. Linh kiện chuyển dữ liệu thu về ứng dụng trên máy tính và chuyển lệnh từ máy tính vào bus FPGA.',
      control: 'CLKOUT, RD#, WR#, OE#, RXF# và TXE# điều phối giao tiếp FIFO.'
    },
    dac: {
      name: 'AD9708', role: 'Bộ chuyển đổi D/A', shortRole: 'DAC phát', board: 'Main Board', refs: ['U3'],
      description: 'Chuyển mã 8 bit từ FPGA thành dòng điện tương tự vi sai. Tín hiệu qua bộ lọc tái tạo trước khi đến bộ trộn TX.',
      control: 'Xung nhịp chuyển đổi và tín hiệu DAC_SLEEP.'
    },
    mcu: {
      name: 'STM32F746', role: 'Vi điều khiển', board: 'Main Board', refs: ['U2'],
      description: 'Điều phối bật nguồn, cấu hình ngoại vi và đọc trạng thái. MCU cũng đọc phép đo giám sát và điều phối các ngõ ra điều khiển.',
      control: 'SPI, I²C và GPIO tùy thiết bị; trao đổi trạng thái với FPGA.'
    },
    clock: {
      name: 'AD9523', role: 'Phân phối xung nhịp', board: 'Frequency Synthesizer Board', refs: ['IC1'],
      description: 'Tạo và phân phối xung nhịp tham chiếu cho ADC, DAC, FPGA và các bộ tổng hợp LO. Mã linh kiện trong danh mục sản xuất là AD9523BCPZ.',
      control: 'SPI, SYNC và RESET; đọc trạng thái qua các chân STATUS.'
    },
    pll: {
      name: 'ADF4382A', role: 'Bộ tổng hợp LO', board: 'Frequency Synthesizer Board', refs: ['U6', 'U1'],
      description: 'Tạo tín hiệu dao động nội từ xung nhịp tham chiếu. U6 cấp LO cho nhánh RX, U1 cấp LO cho nhánh TX.',
      control: 'SPI, chân CE, các tín hiệu đồng bộ và ngõ báo khóa.'
    },
    sense: {
      name: 'INA241A3', role: 'Khuếch đại đo dòng', board: 'Main Board',
      refs: ['U11', ...Array.from({ length: 15 }, (_, index) => `U${index + 73}`)],
      description: 'Khuếch đại điện áp rơi trên điện trở shunt. Ngõ ra tương tự biểu diễn dòng tĩnh được đưa sang ADS7830 để STM32 đọc.',
      control: 'Đo tín hiệu tương tự với hệ số khuếch đại cố định.'
    },
    monitorAdc: {
      name: 'ADS7830', role: 'ADC giám sát I²C', board: 'Main Board', refs: ['U88', 'U89', 'U10'],
      description: 'ADC nhiều kênh đọc ngõ vào tương tự và trả mã số qua I²C. U88/U89 đọc dòng tĩnh, U10 đọc nhiệt độ từ các điện trở nhiệt.',
      control: 'STM32 chọn kênh và đọc mẫu qua I²C.'
    },
    biasDac: {
      name: 'DAC5578', role: 'DAC điều khiển I²C', board: 'Main Board', refs: ['U7', 'U69'],
      description: 'Chuyển giá trị cài đặt số từ STM32 thành điện áp phân cực. Hai IC phục vụ 16 kênh điều khiển.',
      control: 'I²C, LDAC và CLR.'
    }
  };

  const sampleCount = 64;
  const samples = (calculate) => Array.from({ length: sampleCount }, (_, index) => calculate(index));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const frame = (kind, values) => ({ kind, values });
  const transform = (kind, calculate) => (input) => frame(kind, input.values.map(calculate));
  const analogGain = (factor) => transform('analog', (value) => clamp(value * factor, -1, 1));
  const mixer = (cycles) => transform('analog', (value, index) => value * Math.cos(index * Math.PI * 2 * cycles / sampleCount));
  const adc = transform('byte', (value) => Math.round((clamp(value, -1, 1) + 1) * 127.5));
  const dac = transform('analog', (value) => value / 127.5 - 1);
  const receiveDsp = (input) => frame('analog', input.values.map((value, index, values) => {
    const previous = index > 0 ? values[index - 1] : value;
    return (value + previous) / 255 - 1;
  }));
  const makeBit = (predicate) => frame('logic', samples((index) => Number(predicate(index))));
  const digitalHold = (input) => frame('logic', samples((index) => input.values.slice(0, index + 1).some(Boolean) ? 1 : 0));
  const stage = (part, refs, signal, input, output, process) => ({ part: parts[part], refs: refs ?? parts[part].refs, signal, input, output, process });

  const rxStages = [
    stage('frontend', null, 'rf', 'RF từ ăng-ten', 'RF đã khuếch đại', analogGain(1.15)),
    stage('beamformer', null, 'rf', 'RF từ các kênh thu', 'RF RX đã kết hợp', analogGain(.9)),
    stage('mixer', ['U13'], 'rf', 'RF RX và LO RX', 'IF vi sai', mixer(2)),
    stage('amplifier', ['U8'], 'rf', 'IF từ bộ trộn U13', 'IF vi sai đến tầng U4', analogGain(1.25)),
    stage('amplifier', ['U4'], 'rf', 'IF từ tầng U8', 'IF vi sai đến ADC U1', analogGain(1.15)),
    stage('adc', null, 'digital', 'IF vi sai từ U4 và xung lấy mẫu', 'Mẫu LVDS 8 bit và DCO', adc),
    stage('fpga', null, 'digital', 'Mẫu ADC 8 bit', 'Dữ liệu số đã xử lý', receiveDsp),
    stage('usb', null, 'digital', 'Bus FIFO 8 bit từ FPGA', 'Dữ liệu qua USB 2.0', adc)
  ];

  const txStages = [
    stage('fpga', null, 'digital', 'Cấu hình dạng sóng và xung nhịp', 'Mã DAC 8 bit', adc),
    stage('dac', null, 'rf', 'Mã song song 8 bit từ FPGA', 'Tín hiệu tương tự vi sai', dac),
    stage('mixer', ['U5'], 'rf', 'Tín hiệu từ DAC và LO TX', 'RF TX', mixer(4)),
    stage('beamformer', null, 'rf', 'RF TX từ bộ trộn', 'RF TX phân phối theo kênh', analogGain(.9)),
    stage('frontend', null, 'rf', 'RF TX từ ADAR1000', 'RF TX đến nhánh ăng-ten', analogGain(1.2))
  ];

  const spiStages = [
    stage('mcu', null, 'control', 'Yêu cầu đổi trạng thái', 'Lệnh cấu hình SPI', (input, settings) => makeBit((index) => settings.enabled && index >= settings.level && index < settings.level + 8 && index % 2 === 0)),
    stage('beamformer', null, 'control', 'Dữ liệu cấu hình SPI', 'Tín hiệu điều khiển thu/phát', digitalHold),
    stage('frontend', null, 'control', 'Mức điều khiển từ ADAR1000', 'Chế độ RF đã chọn', digitalHold)
  ];

  const clockStages = [
    stage('mcu', null, 'control', 'Yêu cầu đồng bộ', 'Lệnh cấu hình xung nhịp và LO', (input, settings) => makeBit((index) => settings.enabled && index >= settings.level && index < settings.level + 8)),
    stage('clock', null, 'control', 'Xung nhịp tham chiếu và cấu hình từ MCU', 'Xung nhịp tham chiếu đã phân phối', (input, settings) => makeBit((index) => settings.enabled && index >= settings.level + 3 && index % 4 < 2)),
    stage('pll', null, 'rf', 'Xung nhịp tham chiếu và cấu hình từ MCU', 'LO TX/RX và trạng thái khóa', (input, settings) => frame('analog', samples((index) => settings.enabled && index >= settings.level + 7 ? Math.sin(index * Math.PI / 3) * .7 : 0)))
  ];

  const readSensors = transform('byte', (value) => Math.round(clamp(value, 0, 1) * 255));
  const currentStages = [
    stage('sense', null, 'rf', 'Điện áp chênh lệch trên shunt', 'Điện áp tỷ lệ với dòng', analogGain(1.15)),
    stage('monitorAdc', ['U88', 'U89'], 'digital', 'Điện áp đo dòng từ INA241A3', 'Mã đo dòng 8 bit qua I²C', readSensors),
    stage('mcu', null, 'control', 'Mã đo dòng tĩnh qua I²C', 'Lệnh phân cực minh họa qua I²C', transform('byte', (value) => clamp(140 - value, 0, 255))),
    stage('biasDac', null, 'rf', 'Mã cài đặt phân cực qua I²C', 'Điện áp phân cực', transform('analog', (value) => value / 255))
  ];

  const thermalStages = [
    stage('monitorAdc', ['U10'], 'digital', 'Điện áp từ mạch điện trở nhiệt', 'Mã đo nhiệt độ 8 bit qua I²C', readSensors),
    stage('mcu', null, 'control', 'Mã nhiệt độ qua I²C', 'Mức GPIO điều khiển quạt', transform('logic', (value) => Number(value >= 150)))
  ];

  const waveformOptions = { sine: 'Sóng sin', square: 'Sóng vuông', ramp: 'Sóng răng cưa' };
  const waveform = {
    sine: (index) => Math.sin(index / sampleCount * Math.PI * 6),
    square: (index) => index % 16 < 8 ? 1 : -1,
    ramp: (index) => (index % 24) / 12 - 1
  };
  const waveformSource = (kind) => (settings) => frame(kind, samples((index) => waveform[settings.variant](index) * settings.level / 100));
  const defaultSignalSettings = { label: 'Biên độ', min: 0, max: 100, value: 65, unit: '%' };

  const flows = {
    rx: {
      tag: 'RX', title: 'Đường thu', description: 'Từ tín hiệu RF qua các tầng IF đến dữ liệu trên máy tính.',
      variantLabel: 'Tín hiệu vào', options: waveformOptions, level: defaultSignalSettings, enable: 'Xung lấy mẫu ADC',
      input: 'RF từ ăng-ten', output: 'Dữ liệu đến máy tính qua USB', selected: 5,
      stages: () => rxStages, source: waveformSource('analog'), blockedAt: 5
    },
    tx: {
      tag: 'TX', title: 'Đường phát', description: 'Từ mẫu số FPGA qua bộ chuyển đổi D/A và các tầng RF.',
      variantLabel: 'Dạng sóng', options: waveformOptions, level: defaultSignalSettings, enable: 'Cho phép TX',
      input: 'Mẫu dạng sóng', output: 'RF đến nhánh ăng-ten', selected: 1,
      stages: () => txStages, source: waveformSource('analog'), blockedAt: 3
    },
    control: {
      tag: 'SPI', title: 'Điều khiển', description: 'Theo dõi lệnh SPI hoặc tín hiệu đồng bộ từ MCU đến ngoại vi.',
      variantLabel: 'Nhánh điều khiển', options: { spi: 'Thu/phát RF qua SPI', clock: 'Xung nhịp và LO' },
      level: { label: 'Mốc kích hoạt', min: 0, max: 36, value: 8, unit: ' mẫu' }, enable: 'Cho phép lệnh',
      input: 'Yêu cầu từ hệ thống', output: { spi: 'Trạng thái thu/phát', clock: 'LO và trạng thái khóa' }, selected: 0,
      stages: (variant) => variant === 'spi' ? spiStages : clockStages,
      source: (settings) => makeBit((index) => index >= settings.level), blockedAt: 0
    },
    monitor: {
      tag: 'I²C', title: 'Giám sát', description: 'Theo dõi đường đo dòng hoặc nhiệt độ và phản hồi điều khiển.',
      variantLabel: 'Phép đo', options: { current: 'Dòng tĩnh (Idq)', thermal: 'Nhiệt độ' },
      level: { label: 'Mức đầu vào', min: 0, max: 100, value: 55, unit: '%' }, enable: 'Đọc I²C',
      input: { current: 'Điện áp trên điện trở shunt', thermal: 'Điện áp trên điện trở nhiệt' }, output: { current: 'Điện áp phân cực', thermal: 'GPIO điều khiển quạt' }, selected: 0,
      stages: (variant) => variant === 'current' ? currentStages : thermalStages,
      source: (settings) => frame('analog', samples((index) => settings.level / 100 * (.9 + index / (sampleCount - 1) * .1))),
      blockedAt: (variant) => variant === 'current' ? 1 : 0
    }
  };

  function simulate(flow, stages, settings) {
    let input = flow.source(settings);
    const blockedAt = typeof flow.blockedAt === 'function' ? flow.blockedAt(settings.variant) : flow.blockedAt;
    return stages.map((entry, index) => {
      const blocked = !settings.enabled && index >= blockedAt;
      const output = blocked ? null : entry.process(input, settings);
      const result = { input, output };
      input = output;
      return result;
    });
  }

  return { boardLabels, flows, simulate };
})();
