package expo.modules.fitaipose

import kotlin.math.max
import kotlin.math.min

// Follows one athlete across frames; after LOST_FRAME_LIMIT frames without them it
// releases the lock and takes the strongest person, like the web UserTargetTracker.
internal class PoseTargetLock(private val lostFrameLimit: Int = LOST_FRAME_LIMIT) {
  private var lockedBox: FloatArray? = null
  private var missedFrames = 0

  fun reset() {
    lockedBox = null
    missedFrames = 0
  }

  fun select(anchors: Int, score: (Int) -> Float, box: (Int) -> FloatArray): Int {
    val previous = lockedBox
    var best = strongest(anchors, score) { previous == null || boxOverlap(previous, box(it)) > SAME_PERSON_OVERLAP }
    if (best < 0 && previous != null && ++missedFrames > lostFrameLimit) {
      reset()
      best = strongest(anchors, score) { true }
    }
    if (best >= 0) {
      lockedBox = box(best)
      missedFrames = 0
    }
    return best
  }

  private fun strongest(anchors: Int, score: (Int) -> Float, accepts: (Int) -> Boolean): Int {
    var best = -1
    var bestScore = MIN_SCORE
    for (index in 0 until anchors) {
      val value = score(index)
      if (value > bestScore && accepts(index)) {
        bestScore = value
        best = index
      }
    }
    return best
  }

  private fun boxOverlap(a: FloatArray, b: FloatArray): Float {
    val left = max(a[0] - a[2] / 2, b[0] - b[2] / 2)
    val top = max(a[1] - a[3] / 2, b[1] - b[3] / 2)
    val right = min(a[0] + a[2] / 2, b[0] + b[2] / 2)
    val bottom = min(a[1] + a[3] / 2, b[1] + b[3] / 2)
    val intersection = max(0f, right - left) * max(0f, bottom - top)
    return intersection / max(0.001f, a[2] * a[3] + b[2] * b[3] - intersection)
  }

  companion object {
    const val LOST_FRAME_LIMIT = 45
    const val MIN_SCORE = 0.5f
    const val SAME_PERSON_OVERLAP = 0.3f
  }
}
