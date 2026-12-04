import { Setting } from '@/interfaces/settings'
import { SettingType } from '../enums'

const listenbrainz = <Setting>{
    title: 'ListenBrainz',
    desc: 'Scrobble your music to ListenBrainz (self-hosted supported)',
    type: SettingType.listenbrainz,
    state: null,
    action: () => {},
}

export default [listenbrainz]
