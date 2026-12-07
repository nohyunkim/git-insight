const PAGE_WIDTH_MM = 210
const PAGE_HEIGHT_MM = 297
const PAGE_MARGIN_MM = 14
const PAGE_FOOTER_MM = 18
const SECTION_GAP_MM = 6

function getExportGroups(node) {
  const headings = [...node.querySelectorAll(':scope > .result-section-heading')]
  const detailCards = [...node.querySelectorAll(':scope > .detail-grid > .detail-card')]
  return [
    [node.querySelector(':scope > .result-page-heading'), node.querySelector(':scope > .profile-top')],
    [headings[0], node.querySelector(':scope > .metric-grid')],
    [node.querySelector(':scope > .profile-note')],
    [headings[1], detailCards[0]],
    [detailCards[1]],
    [node.querySelector(':scope > .insight-card')],
  ].map((group) => group.filter(Boolean)).filter((group) => group.length)
}

function createExportGroup(nodes) {
  const group = document.createElement('div')
  group.className = 'profile-card pdf-export-group'
  for (const node of nodes) {
    if (node.classList.contains('detail-card')) {
      const detailGrid = document.createElement('div')
      detailGrid.className = 'detail-grid'
      detailGrid.appendChild(node.cloneNode(true))
      group.appendChild(detailGrid)
    } else {
      group.appendChild(node.cloneNode(true))
    }
  }
  return group
}

function splitInsightGroup(insight) {
  const points = [...insight.querySelectorAll(':scope > .insight-points > div')]
  return points.map((point, index) => {
    const section = insight.cloneNode(false)
    section.classList.add('pdf-insight-part')
    if (index === 0) {
      section.appendChild(insight.querySelector(':scope > .insight-heading').cloneNode(true))
      section.appendChild(insight.querySelector(':scope > h3').cloneNode(true))
    }
    const pointContainer = insight.querySelector(':scope > .insight-points').cloneNode(false)
    pointContainer.appendChild(point.cloneNode(true))
    section.appendChild(pointContainer)
    return [section]
  })
}

async function getPngSize(dataUrl) {
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  return { width: image.width, height: image.height }
}

export async function exportCardAsPdf(node, filename) {
  const [{ toPng }, { jsPDF }] = await Promise.all([
    import('html-to-image'),
    import('jspdf'),
  ])
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const stage = document.createElement('div')
  stage.className = 'pdf-export-stage'
  stage.setAttribute('aria-hidden', 'true')
  document.body.appendChild(stage)
  await document.fonts.ready

  const contentWidth = PAGE_WIDTH_MM - PAGE_MARGIN_MM * 2
  const contentHeight = PAGE_HEIGHT_MM - PAGE_MARGIN_MM - PAGE_FOOTER_MM
  let pageY = PAGE_MARGIN_MM

  try {
    const groups = getExportGroups(node)
    for (let index = 0; index < groups.length; index += 1) {
      const nodes = groups[index]
      const group = createExportGroup(nodes)
      stage.appendChild(group)
      const dataUrl = await toPng(group, { cacheBust: true, pixelRatio: 2, backgroundColor: '#ffffff' })
      const image = await getPngSize(dataUrl)
      group.remove()

      const widthScale = contentWidth / image.width
      const heightScale = contentHeight / image.height
      if (nodes[0].classList.contains('insight-card') &&
          !nodes[0].classList.contains('pdf-insight-part') &&
          image.height * widthScale > contentHeight * 0.65) {
        groups.splice(index, 1, ...splitInsightGroup(nodes[0]))
        index -= 1
        continue
      }
      const scale = Math.min(widthScale, heightScale)
      const drawWidth = image.width * scale
      const drawHeight = image.height * scale

      if (pageY > PAGE_MARGIN_MM && pageY + drawHeight > PAGE_HEIGHT_MM - PAGE_FOOTER_MM) {
        pdf.addPage()
        pageY = PAGE_MARGIN_MM
      }
      pdf.addImage(dataUrl, 'PNG', PAGE_MARGIN_MM, pageY, drawWidth, drawHeight, undefined, 'FAST')
      pageY += drawHeight + SECTION_GAP_MM
    }

    const pageCount = pdf.internal.getNumberOfPages()
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      pdf.setPage(pageNumber)
      pdf.setFontSize(9)
      pdf.setTextColor(120, 135, 141)
      pdf.text(`${pageNumber} / ${pageCount}`, PAGE_WIDTH_MM - PAGE_MARGIN_MM, PAGE_HEIGHT_MM - 8, {
        align: 'right',
      })
    }
    pdf.save(filename)
  } finally {
    stage.remove()
  }
}
