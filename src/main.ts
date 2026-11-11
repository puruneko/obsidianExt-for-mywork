import { Plugin } from 'obsidian'

/** プラグインの入口。機能は TASK-2 以降で onload に足す。 */
export default class MyworkPlugin extends Plugin {
  async onload() {
    console.log('mywork: loaded')
  }
}
