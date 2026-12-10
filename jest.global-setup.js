// Runs once before all tests. A fixed time zone with daylight saving time (like Romania),
// so date tests give the same result on every laptop and on GitHub Actions.
module.exports = async () => {
  process.env.TZ = "Europe/Bucharest"
}
