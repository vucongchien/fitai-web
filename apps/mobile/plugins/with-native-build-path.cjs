const { withGradleProperties, withProjectBuildGradle } = require("expo/config-plugins");

const marker = "// FITAI native build paths";

module.exports = function withNativeBuildPath(config) {
  config = withGradleProperties(config, (result) => {
    const value = "-Xmx4096m -XX:MaxMetaspaceSize=1024m";
    const existing = result.modResults.find(
      (item) => item.type === "property" && item.key === "org.gradle.jvmargs",
    );
    if (existing) existing.value = value;
    else result.modResults.push({ type: "property", key: "org.gradle.jvmargs", value });
    return result;
  });
  return withProjectBuildGradle(config, (result) => {
    if (result.modResults.language !== "groovy")
      throw new Error("Expected a Groovy Android project");
    const previous = result.modResults.contents.indexOf(marker);
    if (previous >= 0) {
      const end = result.modResults.contents.indexOf("\n}\n", previous);
      if (end < 0) throw new Error("Invalid native build path configuration");
      result.modResults.contents =
        result.modResults.contents.slice(0, previous) + result.modResults.contents.slice(end + 3);
    }
    const code = `
${marker}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { subproject ->
    ['com.android.application', 'com.android.library'].each { pluginName ->
      subproject.plugins.withId(pluginName) {
        subproject.android.externalNativeBuild.cmake.buildStagingDirectory =
          rootProject.file("../.cxx/" + subproject.name)
      }
    }
  }
}
`;
    const anchor = 'apply plugin: "expo-root-project"';
    if (!result.modResults.contents.includes(anchor))
      throw new Error("Expo root plugin was not found");
    result.modResults.contents = result.modResults.contents.replace(anchor, code + "\n" + anchor);
    return result;
  });
};
