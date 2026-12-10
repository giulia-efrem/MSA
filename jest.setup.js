// Runs before every test file (see "jest" in package.json).

// A pretend AsyncStorage that keeps everything in memory.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
)
