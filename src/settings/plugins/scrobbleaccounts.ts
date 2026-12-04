// All scrobbling services live in one group now: the per-service
// settings files (lastfm, librefm, listenbrainz) are gone, replaced by
// the accounts list rendered by ScrobbleAccounts.vue.
import { Setting } from '@/interfaces/settings'
import { SettingType } from '@/settings/enums'

export default <Setting[]>[
    {
        title: 'Scrobbling accounts',
        type: SettingType.scrobbleaccounts,
    },
]
