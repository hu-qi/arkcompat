import { TCString } from '@ohos/ohos_iabtcf'

@Entry
@Component
struct Index {
  private decode(encoded: string): string {
    try {
      const model = TCString.decode(encoded)
      return 'decoded version ' + model.version
    } catch {
      return 'rejected'
    }
  }

  build() {
    Column() { Text(this.decode('!')) }
  }
}
