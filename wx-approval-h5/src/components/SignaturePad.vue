<template>
  <div class="signature-pad" ref="containerRef">
    <canvas
      ref="canvasRef"
      class="signature-pad__canvas"
      @mousedown="startDraw"
      @mousemove="drawing"
      @mouseup="endDraw"
      @mouseleave="endDraw"
      @touchstart.prevent="startDraw"
      @touchmove.prevent="drawing"
      @touchend.prevent="endDraw"
    />
    <div class="signature-pad__actions" v-if="showActions">
      <van-button size="small" @click="clear">清除</van-button>
      <van-button size="small" type="primary" @click="confirm">确认</van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const emit = defineEmits(['confirm', 'clear'])
const props = defineProps({
  width: { type: Number, default: 300 },
  height: { type: Number, default: 150 },
  lineWidth: { type: Number, default: 3 },
  lineColor: { type: String, default: '#333' },
  showActions: { type: Boolean, default: true },
})

const canvasRef = ref(null)
const containerRef = ref(null)
let ctx = null
let isDrawing = false
let lastX = 0
let lastY = 0
let hasDrawn = false

onMounted(() => {
  initCanvas()
  window.addEventListener('resize', initCanvas)
})

onUnmounted(() => {
  window.removeEventListener('resize', initCanvas)
})

function initCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return

  const dpr = window.devicePixelRatio || 1
  const rect = containerRef.value?.getBoundingClientRect()
  const w = rect?.width || props.width
  const h = props.height

  canvas.width = w * dpr
  canvas.height = h * dpr
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`

  ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = props.lineWidth
  ctx.strokeStyle = props.lineColor
}

function getPos(e) {
  const canvas = canvasRef.value
  const rect = canvas.getBoundingClientRect()
  const touch = e.touches?.[0]
  const clientX = touch ? touch.clientX : e.clientX
  const clientY = touch ? touch.clientY : e.clientY
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  }
}

function startDraw(e) {
  isDrawing = true
  hasDrawn = true
  const pos = getPos(e)
  lastX = pos.x
  lastY = pos.y
}

function drawing(e) {
  if (!isDrawing) return
  const pos = getPos(e)
  ctx.beginPath()
  ctx.moveTo(lastX, lastY)
  ctx.lineTo(pos.x, pos.y)
  ctx.stroke()
  lastX = pos.x
  lastY = pos.y
}

function endDraw() {
  isDrawing = false
}

function clear() {
  if (!ctx || !canvasRef.value) return
  const dpr = window.devicePixelRatio || 1
  ctx.clearRect(0, 0, canvasRef.value.width / dpr, canvasRef.value.height / dpr)
  hasDrawn = false
  emit('clear')
}

function confirm() {
  if (!hasDrawn) return
  const dataUrl = canvasRef.value.toDataURL('image/png')
  emit('confirm', dataUrl)
}

function isEmpty() {
  return !hasDrawn
}

defineExpose({ clear, confirm, isEmpty })
</script>

<style lang="scss" scoped>
.signature-pad {
  border: 1px dashed #ddd;
  border-radius: 8px;
  overflow: hidden;
  background: #fafafa;

  &__canvas {
    display: block;
    touch-action: none;
  }
  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 8px;
    border-top: 1px solid #eee;
  }
}
</style>
