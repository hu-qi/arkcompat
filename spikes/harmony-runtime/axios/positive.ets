import { AbortController, AxiosRequestConfig } from '@ohos/axios'

@Entry
@Component
struct Index {
  private check(): string {
    const source = new AbortController()
    const options: AxiosRequestConfig = { signal: source.signal }
    source.abort()
    return options.signal?.aborted ? 'aborted' : 'not aborted'
  }

  build() {
    Column() { Text(this.check()) }
  }
}
