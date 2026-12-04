import { defineStore } from 'pinia'

import { xxl } from '@/composables/useBreakpoints'
import { DBSettings, contextChildrenShowMode } from '@/enums'
import { pluginSetActive, updatePluginSettings } from '@/requests/plugins'

import { updateConfig } from '@/requests/settings'
import { usePlayer } from '@/stores/player'
import { useToast } from '@/stores/notification'
import { content_width } from '../content-width'
import useAxios from '@/requests/useAxios'
import { paths } from '@/config'
import { router } from '@/router'
import { LicenseInfo } from '@/interfaces'
import { clamp, volumeToGain } from '@/utils/audio/volume'

export default defineStore('settings', {
    state: () => ({
        version: '',
        public_key: '',
        extend_width: false,
        locale: '',
        contextChildrenShowMode: contextChildrenShowMode.hover,
        artist_top_tracks_count: 5,
        // repeat_all: true,
        // repeat_one: false,
        repeat: <'all' | 'one' | 'none'>'all',
        root_dir_set: false,
        root_dirs: <string[]>[],

        enablePeriodicScans: false,
        periodicInterval: 0,
        enableWatchDog: false,

        folder_list_mode: false,
        // slider position, NOT an amplitude. see the `volume_gain` getter.
        volume: 1.0,
        mute: false,

        feat: true,
        prodby: true,
        clean_titles: true,
        hide_remaster: true,
        merge_albums: false,
        show_albums_as_singles: false,
        separators: <string[]>[],
        show_playlists_in_folders: false,
        article_aware_sorting: false,

        // client
        useCircularArtistImg: true,
        nowPlayingTrackOnTabTitle: true,
        streaming_quality: 'original',
        streaming_container: 'mp3',

        // plugins
        use_lyrics_plugin: <boolean | undefined>false,
        lyrics_plugin_settings: {
            auto_download: false,
            overide_unsynced: false,
        },
        trust_cloud_lyrics: false,
        lastfm_api_key: '',
        lastfm_api_secret: '',
        lastfm_api_url: 'http://ws.audioscrobbler.com/2.0/',
        lastfm_auth_url: 'https://www.last.fm/api/auth/',
        librefm_api_key: '',
        librefm_api_secret: '',

        scrobble_accounts: <any>[],
        pending_scrobble_auth: <{ accountId: string, token: string } | null>null,

        // audio
        use_silence_skip: true,
        use_crossfade: false,
        crossfade_duration: 1000, // milliseconds
        use_legacy_streaming_endpoint: false,

        // layout
        // INFO: Default to alternate layout from v2.0.0
        layout: 'alternate',
        use_np_img: false,
        use_sidebar: false,

        // stats
        statsgroup: 'artists',
        statsperiod: 'week',
        showInlineFavIcon: false,
        _highlightFavoriteTracks: false,

        device_name: '',
        device_id: '',
        licenseInfo: <LicenseInfo | null>null,

        // classical support
        classical_enabled: false,
    }),
    actions: {
        mapDbSettings(settings: DBSettings) {
            this.version = settings.version
            this.public_key = settings.serverId
            this.root_dirs = settings.rootDirs
            this.feat = settings.extractFeaturedArtists
            this.prodby = settings.removeProdBy
            this.clean_titles = settings.cleanAlbumTitle
            this.hide_remaster = settings.removeRemasterInfo
            this.merge_albums = settings.mergeAlbums
            this.separators = settings.artistSeparators
            this.show_albums_as_singles = settings.showAlbumsAsSingles
            this.show_playlists_in_folders = settings.showPlaylistsInFolderView
            this.article_aware_sorting = settings.artistArticleAwareSorting

            this.enablePeriodicScans = settings.enablePeriodicScans
            this.periodicInterval = settings.scanInterval
            this.enableWatchDog = settings.enableWatchDog

            this.lastfm_api_key = settings.lastfmApiKey
            this.lastfm_api_secret = settings.lastfmApiSecret
            this.lastfm_api_url = settings.lastfmApiUrl || 'http://ws.audioscrobbler.com/2.0/'
            this.lastfm_auth_url = settings.lastfmAuthUrl || 'https://www.last.fm/api/auth/'
            this.librefm_api_key = settings.librefmApiKey || ''
            this.librefm_api_secret = settings.librefmApiSecret || ''
            this.use_lyrics_plugin = settings.plugins.find(p => p.name === 'lyrics_finder')?.active

            if (this.use_lyrics_plugin) {
                this.lyrics_plugin_settings = settings.plugins.find(p => p.name === 'lyrics_finder')?.settings
            }

            this.trust_cloud_lyrics = settings.trustCloudLyrics
            this.device_name = settings.deviceName
            this.device_id = settings.deviceId
            this.licenseInfo = settings.licenseInfo
            this.classical_enabled = settings.classicalEnabled
        },
        setArtistSeparators(separators: string[]) {
            this.separators = separators
        },
        // now playing 👇
        toggleUseNPImg() {
            this.use_np_img = !this.use_np_img
        },
        toggleShowInlineFavIcon() {
            this.showInlineFavIcon = !this.showInlineFavIcon
        },
        toggleHighlightFavoriteTracks() {
            this._highlightFavoriteTracks = !this._highlightFavoriteTracks
        },
        // sidebar 👇
        toggleDisableSidebar() {
            if (this.is_alt_layout) {
                this.use_sidebar = false
                return
            }

            this.use_sidebar = !this.use_sidebar
        },
        toggleExtendWidth() {
            this.extend_width = !this.extend_width
        },
        setLocale(locale: string) {
            this.locale = locale
        },
        // context menu 👇
        setContextChildrenShowMode(mode: contextChildrenShowMode) {
            this.contextChildrenShowMode = mode
        },
        toggleContextChildrenShowMode() {
            this.contextChildrenShowMode =
                this.contextChildrenShowMode === contextChildrenShowMode.click
                    ? contextChildrenShowMode.hover
                    : contextChildrenShowMode.click
        },
        // repeat 👇
        toggleRepeatMode() {
            if (this.repeat == 'all') {
                this.repeat = 'one'
                return
            }

            if (this.repeat == 'one') {
                this.repeat = 'none'
                return
            }

            if (this.repeat == 'none') {
                this.repeat = 'all'
            }
        },
        setRootDirs(dirs: string[]) {
            this.root_dirs = dirs
        },
        // folders 👇
        toggleFolderListMode() {
            this.folder_list_mode = !this.folder_list_mode
        },
        toggleCleanTrackTitles() {
            this.clean_titles = !this.clean_titles
        },
        toggleShowAlbumAsSingle() {
            this.show_albums_as_singles = !this.show_albums_as_singles
        },
        // volume 👇
        // takes a slider position, 0 to 1
        setVolume(new_value: number) {
            const { setVolume } = usePlayer()

            this.volume = clamp(new_value)
            setVolume(this.volume_gain)
        },
        toggleMute() {
            this.mute = !this.mute
            const { setMute } = usePlayer()
            setMute(this.mute)
        },
        initializeVolume() {
            const { setVolume, setMute } = usePlayer()
            setVolume(this.volume_gain)
            setMute(this.mute)
        },
        toggleUseCircularArtistImg() {
            this.useCircularArtistImg = !this.useCircularArtistImg
        },
        toggleLyricsPlugin() {
            pluginSetActive('lyrics_finder', !this.use_lyrics_plugin).then(() => {
                this.use_lyrics_plugin = !this.use_lyrics_plugin
            })
        },
        toggleLyricsAutoDownload() {
            const state = this.lyrics_plugin_settings.auto_download ? false : true

            updatePluginSettings('lyrics_finder', {
                ...this.lyrics_plugin_settings,
                auto_download: state,
            }).then(() => {
                this.lyrics_plugin_settings.auto_download = state
            })
        },
        toggleLyricsOverideUnsynced() {
            const state = this.lyrics_plugin_settings.overide_unsynced ? false : true

            updatePluginSettings('lyrics_finder', {
                ...this.lyrics_plugin_settings,
                overide_unsynced: state,
            }).then(() => {
                this.lyrics_plugin_settings.overide_unsynced = state
            })
        },
        // audio 👇
        toggleUseSilenceSkip() {
            this.use_silence_skip = !this.use_silence_skip
        },
        toggleCrossfade() {
            this.use_crossfade = !this.use_crossfade
        },
        setCrossfadeDuration(duration: number) {
            this.crossfade_duration = duration * 1000
        },

        toggleUseLegacyStreamingEndpoint() {
            this.use_legacy_streaming_endpoint = !this.use_legacy_streaming_endpoint
        },

        // layout 👇
        toggleLayout() {
            if (this.layout == '') {
                this.layout = 'alternate'
                this.use_sidebar = false
                this.use_np_img = false
                return
            }

            this.layout = ''
            this.use_np_img = true
        },

        toggleNowPlayingTrackOnTabTitle() {
            this.nowPlayingTrackOnTabTitle = !this.nowPlayingTrackOnTabTitle
        },

        async genericToggleSetting(key: string, value: any, prop: string) {
            // @ts-expect-error
            const oldValue = this[prop]
            // @ts-expect-error
            this[prop] = value

            const res = await updateConfig(key, value)

            if (res.status !== 200) {
                prop = oldValue
                return false
            }

            return true
        },

        async updatePeriodicInterval(interval: number) {
            return await this.genericToggleSetting('scanInterval', interval, 'periodicInterval')
        },

        async toggleWatchdog() {
            return await this.genericToggleSetting('enableWatchDog', !this.enableWatchDog, 'enableWatchDog')
        },

        async togglePeriodicScans() {
            return await this.genericToggleSetting(
                'enablePeriodicScans',
                !this.enablePeriodicScans,
                'enablePeriodicScans'
            )
        },

        async toggleExtractFeaturedArtists() {
            return await this.genericToggleSetting('extractFeaturedArtists', !this.feat, 'feat')
        },

        async toggleRemoveProdBy() {
            return await this.genericToggleSetting('removeProdBy', !this.prodby, 'prodby')
        },

        async toggleRemoveRemasterInfo() {
            return await this.genericToggleSetting('removeRemasterInfo', !this.hide_remaster, 'hide_remaster')
        },

        async toggleCleanAlbumTitle() {
            return await this.genericToggleSetting('cleanAlbumTitle', !this.clean_titles, 'clean_titles')
        },

        async toggleMergeAlbums() {
            return await this.genericToggleSetting('mergeAlbums', !this.merge_albums, 'merge_albums')
        },
        async toggleArticleAwareSorting() {
            return await this.genericToggleSetting(
                'artistArticleAwareSorting',
                !this.article_aware_sorting,
                'article_aware_sorting'
            )
        },

        async toggleShowAlbumsAsSingles() {
            return await this.genericToggleSetting(
                'showAlbumsAsSingles',
                !this.show_albums_as_singles,
                'show_albums_as_singles'
            )
        },
        async toggleTrustCloudLyrics() {
            return await this.genericToggleSetting('trustCloudLyrics', !this.trust_cloud_lyrics, 'trust_cloud_lyrics')
        },
        async toggleShowPlaylistsInFolders() {
            return await this.genericToggleSetting(
                'showPlaylistsInFolderView',
                !this.show_playlists_in_folders,
                'show_playlists_in_folders'
            )
        },
        async fetchScrobbleAccounts() {
            const res = await useAxios({
                url: paths.api.plugins + '/scrobble-accounts',
                method: 'GET',
            })
            if (res.status !== 200) {
                return []
            }
            this.scrobble_accounts = res.data.accounts || []
            return this.scrobble_accounts
        },
        async addScrobbleAccount(payload: {
            service: string
            label?: string
            api_url?: string
            auth_url?: string
            api_key?: string
            api_secret?: string
            token?: string
        }) {
            const res = await useAxios({
                url: paths.api.plugins + '/scrobble-accounts',
                method: 'POST',
                props: payload,
            })
            if (res.status !== 200) {
                return { ok: false, account: null, error: res.data?.error || 'Could not add that account.' }
            }
            await this.fetchScrobbleAccounts()
            return { ok: true, account: res.data.account, error: '' }
        },
        async deleteScrobbleAccount(id: string) {
            const res = await useAxios({
                url: paths.api.plugins + '/scrobble-accounts/' + id,
                method: 'DELETE',
            })
            if (res.status !== 200) {
                return false
            }
            this.scrobble_accounts = this.scrobble_accounts.filter((a: any) => a.id !== id)
            return true
        },
        async startScrobbleAccountAuth(account: any) {
            const res = await useAxios({
                url: paths.api.plugins + '/scrobble-accounts/' + account.id + '/auth-token',
                method: 'POST',
            })
            if (res.status !== 200) {
                useToast().showError(res.data?.error || 'Could not reach the service for an auth token.')
                return false
            }
            this.pending_scrobble_auth = { accountId: account.id, token: res.data.token }
            window.open(res.data.auth_url, '_blank')
            return true
        },
        async finishScrobbleAccountAuth(accountId: string) {
            const pending = this.pending_scrobble_auth
            if (!pending || pending.accountId !== accountId) {
                return false
            }
            const res = await useAxios({
                url: paths.api.plugins + '/scrobble-accounts/' + accountId + '/session',
                method: 'POST',
                props: {
                    token: pending.token,
                },
            })
            if (res.status !== 200) {
                useToast().showError(res.data?.error || 'That approval did not go through yet.')
                return false
            }
            this.pending_scrobble_auth = null
            await this.fetchScrobbleAccounts()
            return true
        },
        setStreamingQuality(quality: string) {
            this.streaming_quality = quality
        },
        setStatsGroup(group: string) {
            this.statsgroup = group
        },
        setStatsPeriod(period: string) {
            this.statsperiod = period
        },
        updateLicenseInfo(info: LicenseInfo | null) {
            this.licenseInfo = info
        },
        async toggleClassicalEnabled() {
            return await this.genericToggleSetting('classicalEnabled', !this.classical_enabled, 'classical_enabled')
        },
    },
    getters: {
        can_extend_width(): boolean {
            return this.is_default_layout && xxl.value
        },
        crossfade_duration_seconds(): number {
            return this.crossfade_duration / 1000
        },
        crossfade_on(): boolean {
            return this.use_crossfade && this.crossfade_duration > 0
        },
        // the amplitude to feed the audio elements. never assign `volume` directly
        volume_gain(): number {
            return volumeToGain(this.volume)
        },
        is_default_layout: state => state.layout === '',
        is_alt_layout: state => state.layout === 'alternate' && content_width.value > 900,
        highlightFavoriteTracks(): boolean {
            return (
                !router.currentRoute.value.name?.toString().toLowerCase().startsWith('favorite') &&
                this._highlightFavoriteTracks
            )
        },
    },
    persist: {
        afterRestore: context => {
            let store = context.store
            store.root_dirs = []
            store.root_dir_set = false

            // reset plugin settings
            store.use_lyrics_plugin = false
            store.lyrics_plugin_settings = {}
            store.licenseInfo = null
        },
    },
})
