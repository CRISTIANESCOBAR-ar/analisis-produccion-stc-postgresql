import { h } from 'vue'
import { machineInfo, machineLabel, MACHINE_CATALOG } from '../../../shared/plantaLabels.js'

// Available in every template, while exports keep using the same shared function.
export const MachineName = {
  name: 'MachineName',
  props: { code: { type: [String, Number], default: '' }, sector: { type: String, default: '' }, lado: { type: String, default: '' } },
  setup(props) {
    return () => {
      const info = machineInfo(props.code, props.sector, { lado: props.lado })
      return h('span', {
        title: [info.rawCode ? `Código original: ${info.rawCode}` : '', info.warning].filter(Boolean).join(' · '),
        'data-machine-status': info.status,
        class: { 'text-amber-800': info.status === 'en_desuso' }
      }, info.label)
    }
  }
}

export default {
  install(app) {
    app.config.globalProperties.$machineLabel = machineLabel
    app.config.globalProperties.$machineInfo = machineInfo
    app.provide('plantaMachines', Object.freeze({ machineInfo, machineLabel, catalog: MACHINE_CATALOG }))
    app.component('MachineName', MachineName)
  }
}
