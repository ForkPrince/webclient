<template>
    <div class="scrobble-accounts">
        <p class="intro">
            Connect as many scrobbling accounts as you like — Last.fm, Libre.fm and ListenBrainz.
            Every track you play is scrobbled to each connected account.
        </p>

        <div v-if="accounts.length === 0" class="empty">No scrobbling accounts connected yet.</div>

        <div v-for="account in accounts" :key="account.id" class="account rounded-sm">
            <div class="info">
                <div class="name">
                    {{ account.label }}
                    <span class="service">{{ serviceLabel(account.service) }}</span>
                </div>
                <div class="meta">
                    <span v-if="account.user_name">as {{ account.user_name }}</span>
                    <span v-else-if="account.connected">Connected</span>
                    <span v-else>Not connected</span>
                    <span class="url">{{ account.api_url }}</span>
                </div>
            </div>
            <div class="row-actions">
                <button
                    v-if="account.service !== 'listenbrainz' && !account.connected && !isPending(account.id)"
                    type="button"
                    @click="connect(account)"
                >
                    Connect
                </button>
                <button v-if="isPending(account.id)" type="button" @click="finish(account)">Finish</button>
                <button type="button" class="remove" @click="remove(account)">Remove</button>
            </div>
        </div>

        <form class="add-form" @submit.prevent="add">
            <div class="field-label"><span>Add account</span></div>
            <div class="service-picker">
                <button
                    v-for="s in services"
                    :key="s"
                    type="button"
                    :class="{ selected: service === s }"
                    @click="service = s"
                >
                    {{ serviceLabel(s) }}
                </button>
            </div>

            <label class="field-label">
                <span>Name (optional)</span>
                <div class="field rounded-sm">
                    <input v-model="label" type="text" :placeholder="serviceLabel(service)" autocomplete="off" />
                </div>
            </label>

            <template v-if="service === 'listenbrainz'">
                <label class="field-label">
                    <span>ListenBrainz token</span>
                    <div class="field rounded-sm">
                        <input
                            v-model="token"
                            :type="showToken ? 'text' : 'password'"
                            placeholder="Paste your token from listenbrainz.org/settings"
                            autocomplete="off"
                            autocapitalize="off"
                            spellcheck="false"
                        />
                        <button type="button" class="eye" @click="showToken = !showToken">
                            <EyeSvg v-if="showToken" />
                            <EyeSlashSvg v-else />
                        </button>
                    </div>
                </label>
                <label class="field-label">
                    <span>API URL (optional)</span>
                    <div class="field rounded-sm">
                        <input
                            v-model="apiUrl"
                            type="url"
                            placeholder="https://api.listenbrainz.org"
                            autocomplete="off"
                            autocapitalize="off"
                            spellcheck="false"
                        />
                    </div>
                </label>
            </template>

            <template v-else>
                <label class="field-label">
                    <span>API URL (optional)</span>
                    <div class="field rounded-sm">
                        <input
                            v-model="apiUrl"
                            type="url"
                            :placeholder="defaultApiUrl"
                            autocomplete="off"
                            autocapitalize="off"
                            spellcheck="false"
                        />
                    </div>
                </label>
                <label class="field-label">
                    <span>Auth page URL (optional)</span>
                    <div class="field rounded-sm">
                        <input
                            v-model="authUrl"
                            type="url"
                            :placeholder="defaultAuthUrl"
                            autocomplete="off"
                            autocapitalize="off"
                            spellcheck="false"
                        />
                    </div>
                </label>
                <template v-if="service === 'lastfm'">
                    <label class="field-label">
                        <span>API key (optional — server default is used if empty)</span>
                        <div class="field rounded-sm">
                            <input v-model="apiKey" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" />
                        </div>
                    </label>
                    <label class="field-label">
                        <span>API secret (optional)</span>
                        <div class="field rounded-sm">
                            <input
                                v-model="apiSecret"
                                type="password"
                                autocomplete="off"
                                autocapitalize="off"
                                spellcheck="false"
                            />
                        </div>
                    </label>
                </template>
                <p class="hint">
                    Press Connect to create the account, approve it in your browser, then press Finish on the account above.
                </p>
            </template>

            <div v-if="error" class="error">{{ error }}</div>

            <div class="actions">
                <button type="submit" :disabled="adding">
                    {{ adding ? 'Adding…' : service === 'listenbrainz' ? 'Save account' : 'Connect' }}
                </button>
            </div>
        </form>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import EyeSvg from '@/assets/icons/eye.svg'
import EyeSlashSvg from '@/assets/icons/eye.slash.svg'
import useSettings from '@/stores/settings'
import { useToast } from '@/stores/notification'

const settings = useSettings()
const toast = useToast()

type Service = 'lastfm' | 'librefm' | 'listenbrainz'
const services: Service[] = ['lastfm', 'librefm', 'listenbrainz']

const service = ref<Service>('lastfm')
const label = ref('')
const token = ref('')
const apiUrl = ref('')
const authUrl = ref('')
const apiKey = ref('')
const apiSecret = ref('')
const showToken = ref(false)
const adding = ref(false)
const error = ref('')

const accounts = computed(() => settings.scrobble_accounts || [])

const defaultApiUrl = computed(() =>
    service.value === 'librefm' ? 'https://libre.fm/2.0/' : settings.lastfm_api_url || 'http://ws.audioscrobbler.com/2.0/'
)
const defaultAuthUrl = computed(() =>
    service.value === 'librefm' ? 'https://libre.fm/api/auth/' : settings.lastfm_auth_url || 'https://www.last.fm/api/auth/'
)

function serviceLabel(s: string) {
    return s === 'lastfm' ? 'Last.fm' : s === 'librefm' ? 'Libre.fm' : 'ListenBrainz'
}

function isPending(accountId: string) {
    return settings.pending_scrobble_auth?.accountId === accountId
}

function resetForm() {
    label.value = ''
    token.value = ''
    apiUrl.value = ''
    authUrl.value = ''
    apiKey.value = ''
    apiSecret.value = ''
    error.value = ''
}

async function add() {
    error.value = ''
    if (service.value === 'listenbrainz' && !token.value.trim()) {
        error.value = 'Paste your ListenBrainz token first.'
        return
    }

    adding.value = true
    try {
        const payload: Record<string, string> = { service: service.value }
        if (label.value.trim()) payload.label = label.value.trim()
        if (apiUrl.value.trim()) payload.api_url = apiUrl.value.trim()
        if (service.value === 'listenbrainz') {
            payload.token = token.value.trim()
        } else {
            if (authUrl.value.trim()) payload.auth_url = authUrl.value.trim()
            if (apiKey.value.trim()) payload.api_key = apiKey.value.trim()
            if (apiSecret.value.trim()) payload.api_secret = apiSecret.value.trim()
        }

        const res = await settings.addScrobbleAccount(payload)
        if (!res.ok) {
            error.value = res.error
            return
        }

        if (service.value === 'listenbrainz') {
            toast.showSuccess(
                res.account?.user_name
                    ? `ListenBrainz connected as ${res.account.user_name}.`
                    : 'ListenBrainz account added.'
            )
            resetForm()
            return
        }

        const started = await settings.startScrobbleAccountAuth(res.account)
        if (started) {
            toast.showSuccess('Approve the connection in your browser, then press Finish on the account above.')
            resetForm()
        }
    } finally {
        adding.value = false
    }
}

async function connect(account: any) {
    const started = await settings.startScrobbleAccountAuth(account)
    if (started) {
        toast.showSuccess('Approve the connection in your browser, then press Finish on the account above.')
    }
}

async function finish(account: any) {
    const ok = await settings.finishScrobbleAccountAuth(account.id)
    if (ok) {
        toast.showSuccess(`${account.label} connected.`)
    }
}

async function remove(account: any) {
    const ok = await settings.deleteScrobbleAccount(account.id)
    if (ok) {
        toast.showSuccess(`${account.label} removed.`)
    }
}

onMounted(() => {
    settings.fetchScrobbleAccounts()
})
</script>

<style lang="scss" scoped>
.scrobble-accounts {
    // Rendered as a child of Group.vue's .setting-item grid: span both
    // columns so the list + form get the full settings width.
    grid-column: 1 / -1;
    display: grid;
    gap: $small;
    width: 100%;

    .intro {
        margin: 0;
        opacity: 0.75;
        font-size: 0.8rem;
        font-weight: 500;
    }

    .empty {
        opacity: 0.5;
        font-size: 0.8rem;
        font-weight: 500;
    }

    .account {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: $small;
        background-color: $gray5;
        border: solid 1px $gray4;
        padding: $small;

        .info {
            display: grid;
            gap: $smaller;
            min-width: 0;

            .name {
                font-weight: 600;
                font-size: 0.9rem;

                .service {
                    opacity: 0.5;
                    font-weight: 500;
                    font-size: 0.8rem;
                    margin-left: $smaller;
                }
            }

            .meta {
                display: flex;
                gap: $small;
                flex-wrap: wrap;
                opacity: 0.75;
                font-size: 0.8rem;
                font-weight: 500;

                .url {
                    font-family: 'SF Mono', monospace;
                    font-size: 0.75rem;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
            }
        }

        .row-actions {
            display: flex;
            gap: $small;
            flex-shrink: 0;

            .remove {
                background-color: transparent;
                border: solid 1px $gray4;
            }
        }
    }

    .add-form {
        display: grid;
        gap: $small;
        border-top: solid 1px $gray5;
        padding-top: $small;
    }

    .service-picker {
        display: flex;
        gap: $small;

        button {
            background-color: $gray5;
            border: solid 1px $gray4;

            &.selected {
                border-color: $blue;
            }
        }
    }

    .field-label {
        display: grid;
        gap: $smaller;
        font-size: 0.8rem;
        font-weight: 500;
    }

    .field {
        display: flex;
        align-items: center;
        gap: $small;
        background-color: $gray5;
        border: solid 1px $gray4;
        padding: 0 $small;

        &:focus-within {
            border-color: $blue;
        }

        input {
            height: 2.25rem;
            width: 100%;
            border: none;
            outline: none;
            background: none;
            padding: 0;
            font-size: 12px;
            font-family: 'SF Mono', monospace;
            color: $white;
            -webkit-text-fill-color: $white;
            caret-color: $white;

            &::placeholder {
                color: #d1d1d1;
                opacity: 0.5;
                -webkit-text-fill-color: #d1d1d1;
            }
        }

        .eye {
            background: none;
            padding: 0;
            height: auto;

            &:hover {
                background: none;
            }

            svg {
                height: 1rem;
            }
        }
    }

    .hint {
        margin: 0;
        opacity: 0.6;
        font-size: 0.8rem;
        font-weight: 500;
    }

    .error {
        color: $red;
        font-size: 0.8rem;
        font-weight: 500;
    }

    .actions {
        display: flex;
        gap: $small;
    }
}
</style>
