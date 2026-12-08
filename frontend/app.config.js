// iOS'a özel InfoPlist çevirileri (locales/*.json) Android'de strings.xml'e
// yazılınca lintVitalRelease "ExtraTranslation" hatasıyla derlemeyi düşürüyor.
// Bu yüzden `locales` yalnız iOS derlemesinde kalır.
module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PLATFORM === 'android') {
    const { locales, ...rest } = config;
    return rest;
  }
  return config;
};
