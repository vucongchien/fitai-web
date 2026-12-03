package expo.modules.fitaipose

import org.junit.Assert.assertEquals
import org.junit.Test

class PoseTargetLockTest {
  private data class Person(val score: Float, val box: FloatArray)

  private val athlete = Person(0.9f, floatArrayOf(100f, 100f, 50f, 100f))
  private val stranger = Person(0.95f, floatArrayOf(400f, 100f, 50f, 100f))
  private val weakAthlete = Person(0.4f, athlete.box)

  private fun PoseTargetLock.frame(vararg people: Person): Int =
    select(people.size, { people[it].score }, { people[it].box })

  @Test
  fun `locks the highest score above the minimum`() {
    val lock = PoseTargetLock()
    assertEquals(1, lock.frame(weakAthlete, athlete))
    assertEquals(-1, PoseTargetLock().frame(weakAthlete))
  }

  @Test
  fun `ignores a stranger that does not overlap`() {
    val lock = PoseTargetLock()
    lock.frame(athlete)
    assertEquals(1, lock.frame(stranger, athlete))
  }

  @Test
  fun `keeps the lock through 45 missed frames`() {
    val lock = PoseTargetLock()
    lock.frame(athlete)
    repeat(45) { assertEquals(-1, lock.frame(stranger)) }
  }

  @Test
  fun `relocks on frame 46`() {
    val lock = PoseTargetLock()
    lock.frame(athlete)
    repeat(45) { lock.frame(stranger) }
    assertEquals(0, lock.frame(stranger))
    assertEquals(-1, lock.frame(athlete))
  }

  @Test
  fun `a match resets the miss count`() {
    val lock = PoseTargetLock()
    lock.frame(athlete)
    repeat(44) { lock.frame(stranger) }
    assertEquals(0, lock.frame(athlete))
    repeat(45) { assertEquals(-1, lock.frame(stranger)) }
  }

  @Test
  fun `reset clears the lock`() {
    val lock = PoseTargetLock()
    lock.frame(athlete)
    lock.reset()
    assertEquals(0, lock.frame(stranger))
  }
}
