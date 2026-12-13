import axios, { AxiosRequestConfig } from '@ohos/axios'

@Entry
@Component
struct Index {
  private check(): string {
    const source = axios.CancelToken.source()
    const options: AxiosRequestConfig = { cancelToken: source.token }
    source.cancel('cancelled')
    return options.cancelToken ? 'token configured' : 'no token'
  }

  build() {
    Column() { Text(this.check()) }
  }
}
