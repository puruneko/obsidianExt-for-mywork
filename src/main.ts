import { Plugin } from 'obsidian'
import { VIEWS } from './views'

/** プラグインの入口。機能は TASK-2 以降で onload に足す。 */
export default class MyworkPlugin extends Plugin {
  async onload() {
    // ビューの部品をバンドルに入れる（使うのは TASK-5・7）。Svelte が 1 つになることを確かめるため
    void VIEWS
    console.log('mywork: loaded')
  }
}
