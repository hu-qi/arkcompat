import axios, { AxiosResponse, InternalAxiosRequestConfig, AxiosHeaders, AbortController } from '@ohos/axios'
import { hilog } from '@kit.PerformanceAnalysisKit'

class Payload {
  value: number = 7
}

@Entry
@Component
struct Index {
  @State output: string = 'waiting'

  async runCases(): Promise<string[]> {
    const results: string[] = []
    const client = axios.create({
      adapter: async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
        results.push('adapter:' + config.method)
        if (config.method === 'post') {
          results.push('json:' + (config.data === '{"value":7}').toString())
        }
        const response: AxiosResponse = {
          data: '{"value":8}', status: 200, statusText: 'OK', headers: new AxiosHeaders(), config: config
        }
        return response
      }
    })
    client.interceptors.request.use((config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
      results.push('request')
      return config
    })
    client.interceptors.response.use((response: AxiosResponse): AxiosResponse => {
      results.push('response')
      return response
    })
    const getResult: AxiosResponse<Payload> = await client.get('/offline')
    results.push('get:' + getResult.data.value)
    const postResult: AxiosResponse<Payload> = await client.post('/offline', new Payload())
    results.push('post:' + postResult.data.value)
    const controller = new AbortController()
    controller.abort()
    try {
      await client.get('/offline', { signal: controller.signal })
      results.push('not-cancelled')
    } catch (error) {
      results.push('cancel:' + axios.isCancel(error).toString())
    }
    return results
  }

  aboutToAppear(): void {
    this.runCases().then((results: string[]) => {
      this.output = results.join('\n')
      hilog.info(0x0000, 'ArkAxiosProbe', 'results=%{public}s', JSON.stringify(results))
    }).catch(() => {
      this.output = 'probe-error'
      hilog.error(0x0000, 'ArkAxiosProbe', 'probe-error')
    })
  }

  build() {
    Column() { Text(this.output) }
  }
}
