import { hilog } from '@kit.PerformanceAnalysisKit'
import { observe } from './Cases'

@Entry
@Component
struct Index {
  @State output: string = 'waiting'

  aboutToAppear(): void {
    try {
      const results = observe()
      this.output = results.join('\n')
      hilog.info(0x0000, 'ArkCryptoProbe', 'results=%{public}s', JSON.stringify(results))
    } catch {
      this.output = 'probe-error'
      hilog.error(0x0000, 'ArkCryptoProbe', 'probe-error')
    }
  }

  build() {
    Column() {
      Text('ArkCompat · CryptoJS')
        .fontSize(22)
      Text(this.output)
        .fontSize(16)
    }.width('100%').height('100%').justifyContent(FlexAlign.Center)
  }
}
