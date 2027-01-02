import Phaser from 'phaser'
import { mountScreenUi } from '../screenUi'

export class PlayScene extends Phaser.Scene {
  constructor(){super({key:'PlayScene'})}
  create():void{
    const ui=mountScreenUi(this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,ui.dispose)
  }
}
