const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
  createRunOncePlugin
} = require('@expo/config-plugins');

const REQUIRED_PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.VIBRATE',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.REQUEST_INSTALL_PACKAGES'
];

const WEBKIT_DEPENDENCY = 'androidx.webkit:webkit:1.11.0';
const NATIVE_PACKAGE_NAME = 'SisifoNativePackage';
const FILE_PROVIDER_AUTHORITY = '${applicationId}.fileprovider';
const FILE_PROVIDER_RESOURCE = '@xml/sisifo_file_paths';

function ensurePermissions(androidManifest) {
  const manifest = androidManifest.manifest;
  if (!Array.isArray(manifest['uses-permission'])) {
    manifest['uses-permission'] = [];
  }
  const existing = new Set(
    manifest['uses-permission']
      .map((item) => item?.$?.['android:name'])
      .filter(Boolean)
  );
  for (const permission of REQUIRED_PERMISSIONS) {
    if (!existing.has(permission)) {
      manifest['uses-permission'].push({
        $: { 'android:name': permission }
      });
    }
  }
}

function ensureFileProvider(androidManifest) {
  const manifest = androidManifest.manifest;
  if (!Array.isArray(manifest.application) || manifest.application.length === 0) {
    return;
  }
  const application = manifest.application[0];
  if (!Array.isArray(application.provider)) {
    application.provider = [];
  }

  const existingProvider = application.provider.find(
    (p) => p?.$?.['android:authorities'] === FILE_PROVIDER_AUTHORITY
  );

  if (existingProvider) {
    existingProvider.$['android:name'] = 'androidx.core.content.FileProvider';
    existingProvider.$['android:exported'] = 'false';
    existingProvider.$['android:grantUriPermissions'] = 'true';
    if (!Array.isArray(existingProvider['meta-data'])) {
      existingProvider['meta-data'] = [];
    }
    const meta = existingProvider['meta-data'].find(
      (m) => m?.$?.['android:name'] === 'android.support.FILE_PROVIDER_PATHS'
    );
    if (meta) {
      meta.$['android:resource'] = FILE_PROVIDER_RESOURCE;
    } else {
      existingProvider['meta-data'].push({
        $: {
          'android:name': 'android.support.FILE_PROVIDER_PATHS',
          'android:resource': FILE_PROVIDER_RESOURCE
        }
      });
    }
    return;
  }

  application.provider.push({
    $: {
      'android:name': 'androidx.core.content.FileProvider',
      'android:authorities': FILE_PROVIDER_AUTHORITY,
      'android:exported': 'false',
      'android:grantUriPermissions': 'true'
    },
    'meta-data': [
      {
        $: {
          'android:name': 'android.support.FILE_PROVIDER_PATHS',
          'android:resource': FILE_PROVIDER_RESOURCE
        }
      }
    ]
  });
}

function addWebkitDependency(contents, language) {
  if (contents.includes('androidx.webkit:webkit')) {
    return contents;
  }
  const depLine =
    language === 'kt'
      ? `    implementation("${WEBKIT_DEPENDENCY}")`
      : `    implementation "${WEBKIT_DEPENDENCY}"`;

  const match = contents.match(/dependencies\s*\{/);
  if (!match || match.index === undefined) {
    return `${contents}\n\ndependencies {\n${depLine}\n}\n`;
  }
  const insertAt = match.index + match[0].length;
  return `${contents.slice(0, insertAt)}\n${depLine}${contents.slice(insertAt)}`;
}

function registerNativePackage(contents, language) {
  if (contents.includes(`${NATIVE_PACKAGE_NAME}()`)) {
    return contents;
  }

  if (language === 'kt') {
    // Estilo Expo SDK 52: val packages = PackageList(this).packages ... return packages
    const returnMatch = contents.match(
      /(val\s+packages\s*=\s*PackageList\(this\)\.packages[\s\S]*?)(\n\s*return\s+packages\b)/
    );
    if (returnMatch) {
      return contents.replace(
        returnMatch[0],
        `${returnMatch[1]}\n            packages.add(${NATIVE_PACKAGE_NAME}())${returnMatch[2]}`
      );
    }

    // Estilo React Native padrao: PackageList(this).packages.apply { ... }
    const applyMatch = contents.match(/PackageList\(this\)\.packages\.apply\s*\{/);
    if (applyMatch && applyMatch.index !== undefined) {
      const insertAt = applyMatch.index + applyMatch[0].length;
      return `${contents.slice(0, insertAt)}\n          add(${NATIVE_PACKAGE_NAME}())${contents.slice(insertAt)}`;
    }
  } else {
    // Estilo Java: List<ReactPackage> packages = new PackageList(this).getPackages();
    const javaReturnMatch = contents.match(
      /(new\s+PackageList\(this\)\.getPackages\(\);[\s\S]*?)(\n\s*return\s+packages;)/
    );
    if (javaReturnMatch) {
      return contents.replace(
        javaReturnMatch[0],
        `${javaReturnMatch[1]}\n      packages.add(new ${NATIVE_PACKAGE_NAME}());${javaReturnMatch[2]}`
      );
    }
  }

  return contents;
}

function copyNativeFiles(projectRoot, androidPackage) {
  const sourceDir = path.join(projectRoot, 'plugins', 'android-native');
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Diretório nativo não encontrado: ${sourceDir}`);
  }

  const packagePath = androidPackage.split('.');
  const javaTargetDir = path.join(
    projectRoot,
    'android',
    'app',
    'src',
    'main',
    'java',
    ...packagePath
  );
  const assetsTargetDir = path.join(
    projectRoot,
    'android',
    'app',
    'src',
    'main',
    'assets'
  );
  const xmlTargetDir = path.join(
    projectRoot,
    'android',
    'app',
    'src',
    'main',
    'res',
    'xml'
  );

  fs.mkdirSync(javaTargetDir, { recursive: true });
  fs.mkdirSync(assetsTargetDir, { recursive: true });
  fs.mkdirSync(xmlTargetDir, { recursive: true });

  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const src = path.join(sourceDir, entry.name);
    if (entry.name.endsWith('.java') || entry.name.endsWith('.kt')) {
      fs.copyFileSync(src, path.join(javaTargetDir, entry.name));
    } else if (entry.name === 'legacy-migrator.html') {
      fs.copyFileSync(src, path.join(assetsTargetDir, entry.name));
    } else if (entry.name === 'sisifo_file_paths.xml') {
      fs.copyFileSync(src, path.join(xmlTargetDir, entry.name));
    }
  }
}

function withSisifoAndroid(config) {
  const androidPackage = config?.android?.package || 'com.sisifo.treino';

  config = withAndroidManifest(config, (modConfig) => {
    ensurePermissions(modConfig.modResults);
    ensureFileProvider(modConfig.modResults);
    return modConfig;
  });

  config = withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = addWebkitDependency(
      modConfig.modResults.contents,
      modConfig.modResults.language
    );
    return modConfig;
  });

  config = withMainApplication(config, (modConfig) => {
    modConfig.modResults.contents = registerNativePackage(
      modConfig.modResults.contents,
      modConfig.modResults.language
    );
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      copyNativeFiles(modConfig.modRequest.projectRoot, androidPackage);
      return modConfig;
    }
  ]);

  return config;
}

module.exports = createRunOncePlugin(withSisifoAndroid, 'with-sisifo-android', '2.0.0');
