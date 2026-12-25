'use strict'
;(() => {
  // src/message/page.ts
  var messagePage = {
    axis: {
      byte: 'bytes',
      bytePerEntry: 'bytes/entry',
      bytePerFile: 'bytes/file',
      bytePerLine: 'bytes/line',
      entry: 'entries',
      file: 'files',
      line: 'lines',
      linePerEntry: 'lines/entry',
      linePerFile: 'lines/file',
    },
    line: {
      byteAllocated: 'bytes allocated (nominal 4 KiB)',
    },
    problem: {
      elementMissing: (selector) => `The page has no ${selector}`,
    },
    summary: {
      byte: 'byte',
      byteAllocated: 'byte allocated (nominal 4 KiB)',
      bytePerEntry: 'byte / entry',
      bytePerFile: 'byte / file',
      bytePerLine: 'byte / line',
      entry: 'entry',
      file: 'file',
      line: 'line',
      linePerEntry: 'line / entry',
      linePerFile: 'line / file',
    },
    title: (project4) => `${project4} stats`,
    tooltip: {
      commitMissing: 'not committed yet',
    },
    top: {
      dataMissing: 'no data yet',
    },
  }

  // src/ratio/decimal.ts
  var ratioDecimal = { byte: 0, bytePerLine: 1, line: 1 }

  // src/page/graph/color.ts
  var pageGraphColor = {
    byte: '#ce9178',
    bytePerLine: '#dcdcaa',
    entry: '#c586c0',
    file: '#4ec9b0',
    grid: '#333',
    legend: '#888',
    line: '#9cdcfe',
    needle: '#666',
    tick: '#555',
  }

  // src/page/graph/line/width.ts
  var pageGraphLineWidth = { entry: 1.5, file: 4 }

  // src/page/graph/(card)/byte/per/file.ts
  var pageGraphCardBytePerFile = {
    axis: [
      {
        color: pageGraphColor.byte,
        hasGrid: false,
        id: 'y',
        position: 'right',
        text: messagePage.axis.bytePerFile,
      },
      {
        color: pageGraphColor.entry,
        hasGrid: true,
        id: 'y1',
        position: 'left',
        text: messagePage.axis.bytePerEntry,
      },
    ],
    canvas: '#c1',
    decimals: ratioDecimal.byte,
    line: [
      {
        axis: 'y1',
        color: pageGraphColor.entry,
        label: messagePage.axis.bytePerEntry,
        read: ({ bytePerEntry }) => bytePerEntry,
        width: pageGraphLineWidth.entry,
      },
      {
        axis: 'y',
        color: pageGraphColor.byte,
        label: messagePage.axis.bytePerFile,
        read: ({ bytePerFile }) => bytePerFile,
        width: pageGraphLineWidth.file,
      },
    ],
  }

  // src/page/graph/(card)/byte/per/line.ts
  var pageGraphCardBytePerLine = {
    axis: [
      {
        color: pageGraphColor.bytePerLine,
        hasGrid: true,
        id: 'y',
        position: 'left',
        text: messagePage.axis.bytePerLine,
      },
    ],
    canvas: '#c3',
    decimals: ratioDecimal.bytePerLine,
    line: [
      {
        axis: 'y',
        color: pageGraphColor.bytePerLine,
        label: messagePage.axis.bytePerLine,
        read: ({ bytePerLine }) => bytePerLine,
        width: pageGraphLineWidth.file,
      },
    ],
  }

  // src/page/graph/(card)/count.ts
  var pageGraphCardCount = {
    axis: [
      {
        color: pageGraphColor.file,
        hasGrid: true,
        id: 'y',
        position: 'left',
        text: messagePage.axis.file,
      },
      {
        color: pageGraphColor.entry,
        hasGrid: false,
        id: 'y3',
        position: 'left',
        text: messagePage.axis.entry,
      },
      {
        color: pageGraphColor.line,
        hasGrid: false,
        id: 'y1',
        position: 'right',
        text: messagePage.axis.line,
      },
      {
        color: pageGraphColor.byte,
        hasGrid: false,
        id: 'y2',
        position: 'right',
        text: messagePage.axis.byte,
      },
    ],
    canvas: '#c0',
    decimals: 0,
    line: [
      {
        axis: 'y',
        color: pageGraphColor.file,
        label: messagePage.axis.file,
        read: ({ file }) => file,
        width: pageGraphLineWidth.file,
      },
      {
        axis: 'y3',
        color: pageGraphColor.entry,
        label: messagePage.axis.entry,
        read: ({ entry: entry2 }) => entry2,
        width: pageGraphLineWidth.entry,
      },
      {
        axis: 'y1',
        color: pageGraphColor.line,
        label: messagePage.axis.line,
        read: ({ line }) => line,
      },
      {
        axis: 'y2',
        color: pageGraphColor.byte,
        label: messagePage.axis.byte,
        read: ({ byte }) => byte,
      },
      {
        axis: 'y2',
        color: pageGraphColor.byte,
        isDashed: true,
        label: messagePage.line.byteAllocated,
        read: ({ byteAllocated }) => byteAllocated,
      },
    ],
  }

  // src/page/graph/(card)/line/per/file.ts
  var pageGraphCardLinePerFile = {
    axis: [
      {
        color: pageGraphColor.line,
        hasGrid: false,
        id: 'y',
        position: 'right',
        text: messagePage.axis.linePerFile,
      },
      {
        color: pageGraphColor.entry,
        hasGrid: true,
        id: 'y1',
        position: 'left',
        text: messagePage.axis.linePerEntry,
      },
    ],
    canvas: '#c2',
    decimals: ratioDecimal.line,
    line: [
      {
        axis: 'y1',
        color: pageGraphColor.entry,
        label: messagePage.axis.linePerEntry,
        read: ({ linePerEntry }) => linePerEntry,
        width: pageGraphLineWidth.entry,
      },
      {
        axis: 'y',
        color: pageGraphColor.line,
        label: messagePage.axis.linePerFile,
        read: ({ linePerFile }) => linePerFile,
        width: pageGraphLineWidth.file,
      },
    ],
  }

  // src/page/graph/card/list.ts
  var pageGraphCardList = [
    pageGraphCardCount,
    pageGraphCardBytePerFile,
    pageGraphCardLinePerFile,
    pageGraphCardBytePerLine,
  ]

  // src/page/graph/dataset/create.ts
  var DASH = { gap: 3, stroke: 6 }
  var FILL_OPACITY = '22'
  var TENSION = 0.3
  function createPageGraphDataset({
    axis,
    color,
    isDashed = false,
    label,
    width,
  }) {
    return {
      backgroundColor: `${color}${FILL_OPACITY}`,
      borderColor: color,
      ...(isDashed && { borderDash: [DASH.stroke, DASH.gap] }),
      ...(width !== void 0 && { borderWidth: width }),
      cubicInterpolationMode: 'monotone',
      data: [],
      label,
      tension: TENSION,
      yAxisID: axis,
    }
  }

  // src/page/graph/element/find.ts
  function findPageGraphElement(selector, kind) {
    const found = document.querySelector(selector)
    if (found instanceof kind) {
      return found
    }
    throw new Error(messagePage.problem.elementMissing(selector))
  }

  // src/page/graph/option/create.ts
  var FONT = { family: 'monospace', size: 10 }
  var FONT_LEGEND = { family: 'monospace', size: 11 }
  var LABEL_ROTATION = 45
  function createGrid(hasGrid) {
    if (hasGrid) {
      return { color: pageGraphColor.grid }
    }
    return { drawOnChartArea: false }
  }
  function createScaleTime() {
    return {
      grid: createGrid(true),
      ticks: {
        color: pageGraphColor.tick,
        font: FONT,
        maxRotation: LABEL_ROTATION,
      },
    }
  }
  function createScale(
    { color, hasGrid, id, position, text },
    decimals,
    range
  ) {
    const frozen = range.find(({ axis }) => axis === id)
    return {
      ...(frozen !== void 0 && { max: frozen.max, min: frozen.min }),
      grid: createGrid(hasGrid),
      position,
      ticks: {
        color,
        font: FONT,
        format: {
          maximumFractionDigits: decimals,
          minimumFractionDigits: decimals,
        },
        precision: decimals,
      },
      title: { color, display: true, font: { size: FONT.size }, text },
    }
  }
  function createPlugin({ entry: entry2 }) {
    function readCommit(point) {
      const commit = point.map(({ dataIndex }) => entry2.at(dataIndex)?.commit)
      return commit.at(0) ?? messagePage.tooltip.commitMissing
    }
    return {
      legend: { labels: { color: pageGraphColor.legend, font: FONT_LEGEND } },
      tooltip: {
        callbacks: { footer: readCommit },
        footerFont: { family: FONT.family, weight: 'normal' },
      },
    }
  }
  function createPageGraphOption({ axis, decimals }, view2, range = []) {
    function showNeedle(...[, element]) {
      view2.needle.show(element.at(0)?.index)
    }
    return {
      animation: false,
      ...(range.length > 0 && { events: [] }),
      interaction: { intersect: true, mode: 'index' },
      onHover: showNeedle,
      plugins: createPlugin(view2),
      responsive: true,
      scales: Object.fromEntries([
        ['x', createScaleTime()],
        ...axis.map((each) => [each.id, createScale(each, decimals, range)]),
      ]),
    }
  }

  // src/page/graph/trend/fit.ts
  var DEGREE = 2
  function multiply(left, right, known) {
    let sum = 0
    for (const index of known) {
      sum += (left.at(index) ?? 0) * (right.at(index) ?? 0)
    }
    return sum
  }
  function project2(vector, direction, known) {
    const share =
      multiply(vector, direction, known) / multiply(direction, direction, known)
    return direction.map((each) => each * share)
  }
  function subtract(left, right) {
    return left.map((each, index) => each - (right.at(index) ?? 0))
  }
  function createDirection(position, known) {
    const direction = []
    for (let power = 0; power <= DEGREE; power += 1) {
      let rest = position.map((each) => each ** power)
      for (const each of direction) {
        rest = subtract(rest, project2(rest, each, known))
      }
      direction.push(rest)
    }
    return direction
  }
  function sumAt(part, index) {
    let sum = 0
    for (const each of part) {
      sum += each.at(index) ?? 0
    }
    return sum
  }
  function fitAt(value, part, index) {
    if (value === void 0) {
      return void 0
    }
    return sumAt(part, index)
  }
  function fitPageGraphTrend(value) {
    const position = value.keys().toArray()
    const known = position.filter((index) => value.at(index) !== void 0)
    if (known.length <= DEGREE) {
      return [...value]
    }
    const vector = value.map((each = 0) => each)
    const part = createDirection(position, known).map((each) =>
      project2(vector, each, known)
    )
    return value.map((each, index) => fitAt(each, part, index))
  }

  // src/page/graph/chart.ts
  var POINT = { pointHoverRadius: 4, pointRadius: 3 }
  var POINT_HIDDEN = { pointHoverRadius: 0, pointRadius: 0 }
  function readValue(tally, read) {
    if (tally === void 0) {
      return void 0
    }
    return read(tally)
  }
  var PageGraphChart = class {
    #card
    #chart
    #isTrendShown = false
    #tally = []
    #view
    constructor(card, view2) {
      this.#card = card
      this.#view = view2
      this.#chart = new window.Chart(
        findPageGraphElement(card.canvas, HTMLCanvasElement),
        {
          data: {
            datasets: card.line.map((each) => createPageGraphDataset(each)),
            labels: view2.entry.map(({ label }) => label),
          },
          options: createPageGraphOption(card, view2),
          plugins: [
            {
              afterDatasetsDraw: (frame) => {
                view2.needle.draw(frame)
              },
              id: 'needle',
            },
          ],
          type: 'line',
        }
      )
      this.#listen()
    }
    showTally(tally) {
      const wasTrendShown = this.#isTrendShown
      this.showTrend(false)
      this.#tally = tally
      this.#update()
      this.showTrend(wasTrendShown)
    }
    showTrend(isShown) {
      if (isShown === this.#isTrendShown) {
        return
      }
      this.#isTrendShown = isShown
      this.#update()
    }
    #listen() {
      const { canvas } = this.#chart
      const { needle } = this.#view
      needle.subscribe(() => {
        this.#chart.draw()
      })
      canvas.addEventListener('mouseleave', () => {
        needle.show(void 0)
      })
      const trend = canvas.closest('.card')?.querySelector('.trend')
      trend?.addEventListener('mouseenter', () => {
        this.showTrend(true)
      })
      trend?.addEventListener('mouseleave', () => {
        this.showTrend(false)
      })
    }
    #readPoint() {
      if (this.#isTrendShown) {
        return POINT_HIDDEN
      }
      return POINT
    }
    #readRange() {
      if (!this.#isTrendShown) {
        return []
      }
      return Object.values(this.#chart.scales).map(({ id, max, min }) => ({
        axis: id,
        max,
        min,
      }))
    }
    #readSeries({ read }) {
      const series = this.#tally.map((each) => readValue(each, read))
      if (this.#isTrendShown) {
        return fitPageGraphTrend(series)
      }
      return series
    }
    #update() {
      const {
        data: { datasets },
      } = this.#chart
      for (const [index, line] of this.#card.line.entries()) {
        Object.assign(datasets.at(index) ?? {}, {
          ...this.#readPoint(),
          data: this.#readSeries(line),
        })
      }
      Object.assign(this.#chart, {
        options: createPageGraphOption(
          this.#card,
          this.#view,
          this.#readRange()
        ),
      })
      this.#chart.update('none')
    }
  }

  // src/page/graph/data.ts
  var pageGraphData = { entry: raw, project, scope }

  // src/page/graph/needle.ts
  var PageGraphNeedle = class {
    #index
    #redraw = []
    draw({ chartArea, ctx, scales }) {
      const position =
        this.#index !== void 0 && scales['x']?.getPixelForValue(this.#index)
      if (typeof position !== 'number') {
        return
      }
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(position, chartArea.top)
      ctx.lineTo(position, chartArea.bottom)
      Object.assign(ctx, { lineWidth: 1, strokeStyle: pageGraphColor.needle })
      ctx.stroke()
      ctx.restore()
    }
    show(index) {
      if (index === this.#index) {
        return
      }
      this.#index = index
      for (const redraw of this.#redraw) {
        redraw()
      }
    }
    subscribe(redraw) {
      this.#redraw.push(redraw)
    }
  }

  // src/page/graph/summary/list.ts
  var pageGraphSummaryList = [
    {
      body: '#summaryCount',
      row: [
        {
          decimals: 0,
          label: messagePage.summary.byte,
          read: ({ byte }) => byte,
        },
        {
          decimals: 0,
          label: messagePage.summary.byteAllocated,
          read: ({ byteAllocated }) => byteAllocated,
        },
        {
          decimals: 0,
          label: messagePage.summary.line,
          read: ({ line }) => line,
        },
        {
          decimals: 0,
          label: messagePage.summary.file,
          read: ({ file }) => file,
        },
        {
          decimals: 0,
          label: messagePage.summary.entry,
          read: ({ entry: entry2 }) => entry2,
        },
      ],
    },
    {
      body: '#summaryBytePerFile',
      row: [
        {
          decimals: ratioDecimal.byte,
          label: messagePage.summary.bytePerFile,
          read: ({ bytePerFile }) => bytePerFile,
        },
        {
          decimals: ratioDecimal.byte,
          label: messagePage.summary.bytePerEntry,
          read: ({ bytePerEntry }) => bytePerEntry,
        },
      ],
    },
    {
      body: '#summaryLinePerFile',
      row: [
        {
          decimals: ratioDecimal.line,
          label: messagePage.summary.linePerFile,
          read: ({ linePerFile }) => linePerFile,
        },
        {
          decimals: ratioDecimal.line,
          label: messagePage.summary.linePerEntry,
          read: ({ linePerEntry }) => linePerEntry,
        },
      ],
    },
    {
      body: '#summaryBytePerLine',
      row: [
        {
          decimals: ratioDecimal.bytePerLine,
          label: messagePage.summary.bytePerLine,
          read: ({ bytePerLine }) => bytePerLine,
        },
      ],
    },
  ]

  // src/number/format.ts
  function formatNumber(number, decimals = 0) {
    return number.toLocaleString('en-US', {
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
    })
  }

  // src/trend/direction/read.ts
  var DOWN = { arrow: '▼', name: 'down', sign: '−' }
  var UP = { arrow: '▲', name: 'up', sign: '+' }
  function readTrendDirection(difference) {
    if (difference > 0) {
      return UP
    }
    if (difference < 0) {
      return DOWN
    }
    return void 0
  }

  // src/trend/format.ts
  function formatTrend(current, previous = current, decimals = 0) {
    const difference = current - previous
    const direction = readTrendDirection(difference)
    if (direction === void 0) {
      return ''
    }
    const { arrow, sign } = direction
    return `${sign}${formatNumber(Math.abs(difference), decimals)} ${arrow}`
  }

  // src/page/graph/summary/render.ts
  function createCell(text, kind = '') {
    const cell = document.createElement('td')
    cell.textContent = text
    cell.setAttribute('class', kind)
    return cell
  }
  function readBefore(previous, read) {
    if (previous === void 0) {
      return void 0
    }
    return read(previous)
  }
  function createRow({ decimals, label, read }, last, previous) {
    const value = read(last)
    if (value === void 0) {
      return []
    }
    const before = readBefore(previous, read) ?? value
    const row = document.createElement('tr')
    row.append(
      createCell(label),
      createCell(formatNumber(value, decimals)),
      createCell(
        formatTrend(value, before, decimals),
        readTrendDirection(value - before)?.name
      )
    )
    return [row]
  }
  function renderPageGraphSummary({ body, row }, tally) {
    const [last, previous] = tally.toReversed()
    const element = findPageGraphElement(body, HTMLTableSectionElement)
    element.replaceChildren()
    if (last !== void 0) {
      element.append(...row.flatMap((each) => createRow(each, last, previous)))
    }
  }

  // src/page/graph/summary/list/render.ts
  function renderPageGraphSummaryList(tally) {
    for (const each of pageGraphSummaryList) {
      renderPageGraphSummary(each, tally)
    }
  }

  // src/page/graph/tally/list/read.ts
  function readPageGraphTallyList(entry2, isTestIncluded) {
    if (isTestIncluded) {
      return entry2.map(({ withTest }) => withTest)
    }
    return entry2.map(({ withoutTest }) => withoutTest)
  }

  // src/page/graph/test/pick.ts
  var pageGraphTestPick = {
    excluded: 'excluded',
    key: `codebase-growth:${pageGraphData.project}:test`,
  }

  // src/page/graph/test/included/is.ts
  function readPick() {
    return document.defaultView?.localStorage.getItem(pageGraphTestPick.key)
  }
  function isPageGraphTestIncluded() {
    try {
      return readPick() !== pageGraphTestPick.excluded
    } catch {
      return true
    }
  }

  // src/page/graph/test/pick/store.ts
  function store(isIncluded) {
    const { excluded, key } = pageGraphTestPick
    if (isIncluded) {
      document.defaultView?.localStorage.removeItem(key)
    } else {
      document.defaultView?.localStorage.setItem(key, excluded)
    }
  }
  function storePageGraphTestPick(isIncluded) {
    try {
      store(isIncluded)
      return 'stored'
    } catch {
      return 'refused'
    }
  }

  // src/page/graph/script.ts
  var { entry, project: project3, scope: scope2 } = pageGraphData
  document.title = messagePage.title(project3)
  findPageGraphElement('#asOf', HTMLElement).textContent =
    entry.at(-1)?.label ?? messagePage.top.dataMissing
  findPageGraphElement('#project', HTMLElement).textContent = project3
  findPageGraphElement('#scope', HTMLElement).textContent = scope2
  var view = { entry, needle: new PageGraphNeedle() }
  var chart = pageGraphCardList.map((each) => new PageGraphChart(each, view))
  var input = findPageGraphElement('#test', HTMLInputElement)
  function showTally() {
    const tally = readPageGraphTallyList(entry, input.checked)
    for (const each of chart) {
      each.showTally(tally)
    }
    renderPageGraphSummaryList(tally)
  }
  var hasTestTally = entry.some(({ withoutTest }) => withoutTest !== void 0)
  input.disabled = !hasTestTally
  input.checked = !hasTestTally || isPageGraphTestIncluded()
  input.addEventListener('change', () => {
    storePageGraphTestPick(input.checked)
    showTally()
  })
  showTally()
})()
