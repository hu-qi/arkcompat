import { observe } from './Cases'

@Entry
@Component
struct Index {
  build() {
    Column() {
      Text(observe().join('\n'))
    }
  }
}
