const Platform = {
  OS: 'web',
  Version: 1,
  select(specifics) {
    return specifics.web ?? specifics.default
  },
}

export default Platform
