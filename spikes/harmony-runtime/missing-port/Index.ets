import { check } from './check.js'

@Entry
@Component
struct Index {
  build() {
    Column() {
      Text(check())
    }
  }
}
