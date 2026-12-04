<template>
    <div class="listenbrainz-settings">
        <ol class="setup-steps">
            <li>
                Copy your token from
                <a href="https://listenbrainz.org/settings/" target="_blank" rel="noopener">listenbrainz.org/settings</a>
            </li>
            <li>Paste it below. Leave the API URL empty unless you self-host ListenBrainz or Maloja.</li>
            <li>Press Save once — scrobbles start automatically after that.</li>
        </ol>

        <form @submit.prevent="save">
            <label class="field-label">
                <span>ListenBrainz token</span>
                <div class="field rounded-sm">
                    <input
                        v-model="token"
                        :type="showToken ? 'text' : 'password'"
                        placeholder="Paste your token here"
                        autocomplete="off"
                        autocapitalize="off"
                        spellcheck="false"
                        @input="dirty = true"
                    />
                    <button type="button" class="eye" :aria-label="showToken ? 'Hide token' : 'Show token'" @click="showToken = !showToken">
                        <EyeSvg v-if="showToken" />
                        <EyeSlashSvg v-else />
                    </button>
                </div>
            </label>

            <label class="field-label">
                <span>Custom API URL (optional)</span>
                <div class="field rounded-sm">
                    <input
                        v-model="baseUrl"
                        type="url"
                        placeholder="https://api.listenbrainz.org"
                        autocomplete="off"
                        autocapitalize="off"
                        spellcheck="false"
                        @input="dirty = true"
                    />
                </div>
            </label>

            <div v-if="statusText" class="status" :class="statusKind">
                {{ statusText }}
            </div>

            <div class="actions">
                <button type="submit" :disabled="saving">
                    {{ saving ? 'Saving…' : 'Save' }}
                </button>
                <button v-if="connected" type="button" class="disconnect" :disabled="saving" @click="disconnect">
                    Disconnect
                </button>
            </div>
        </form>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import EyeSvg from '@/assets/icons/eye.svg'
import EyeSlashSvg from '@/assets/icons/eye.slash.svg'
import useSettings from '@/stores/settings'
import { useToast } from '@/stores/notification'

const settings = useSettings()
const toast = useToast()

const DEFAULT_URL = 'https://api.listenbrainz.org'

const token = ref('')
const baseUrl = ref('')
const showToken = ref(false)
const saving = ref(false)
const dirty = ref(false)
const connected = ref(false)
const userName = ref('')
const statusError = ref('')

const statusKind = computed(() => {
    if (statusError.value) return 'error'
    return connected.value ? 'ok' : 'muted'
})

const statusText = computed(() => {
    if (statusError.value) return statusError.value
    if (connected.value) {
        return userName.value
            ? `Connected as ${userName.value} — scrobbling to ${settings.listenbrainz_base_url || DEFAULT_URL}`
            : `Connected — scrobbling to ${settings.listenbrainz_base_url || DEFAULT_URL}`
    }
    return 'Not connected yet'
})

function fillFromStore() {
    if (dirty.value) return
    token.value = settings.listenbrainz_token || ''
    // The default URL is shown as a placeholder, not as a value to edit.
    baseUrl.value = settings.listenbrainz_base_url && settings.listenbrainz_base_url !== DEFAULT_URL
        ? settings.listenbrainz_base_url
        : ''
}

watch(
    () => [settings.listenbrainz_token, settings.listenbrainz_base_url],
    () => fillFromStore()
)

async function refreshStatus() {
    if (!settings.listenbrainz_token) {
        connected.value = false
        userName.value = ''
        return
    }
    const status = await settings.fetchListenBrainzStatus()
    connected.value = status.connected
    userName.value = status.user_name || ''
    if (!status.connected) {
        statusError.value = 'Saved token was rejected by ListenBrainz — paste a fresh token and save again.'
    }
}

async function save() {
    if (!token.value.trim()) {
        toast.showError('Paste your ListenBrainz token first.')
        return
    }

    saving.value = true
    statusError.value = ''
    try {
        const res = await settings.saveListenBrainzSettings(token.value.trim(), baseUrl.value.trim())
        if (res.ok) {
            dirty.value = false
            connected.value = true
            userName.value = res.user_name || ''
            toast.showSuccess(
                res.user_name ? `ListenBrainz connected as ${res.user_name}.` : 'ListenBrainz connected.'
            )
        } else {
            connected.value = false
            statusError.value = res.error || 'That token was rejected by ListenBrainz.'
            toast.showError(statusError.value)
        }
    } finally {
        saving.value = false
    }
}

async function disconnect() {
    saving.value = true
    try {
        await settings.disconnectListenBrainz()
        token.value = ''
        baseUrl.value = ''
        dirty.value = false
        connected.value = false
        userName.value = ''
        statusError.value = ''
        toast.showSuccess('ListenBrainz disconnected.')
    } finally {
        saving.value = false
    }
}

onMounted(() => {
    fillFromStore()
    refreshStatus()
})
</script>

<style lang="scss" scoped>
.listenbrainz-settings {
    // Rendered as a child of Group.vue's .setting-item grid: span both
    // columns so the form gets the full settings width, not just the
    // text column the old per-field inputs were squeezed into.
    grid-column: 1 / -1;
    display: grid;
    gap: $small;
    width: 100%;

    .setup-steps {
        margin: 0;
        padding-left: 1.25rem;
        display: grid;
        gap: $smaller;
        opacity: 0.75;
        font-size: 0.8rem;
        font-weight: 500;

        a {
            color: $blue;
            text-decoration: underline;
        }
    }

    form {
        display: grid;
        gap: $small;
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
            // The old inputs only set `color`, which some browsers ignore
            // for password/autofilled text in favour of
            // -webkit-text-fill-color — leaving typed text invisible
            // (transparent) on the dark field. Set both, plus the caret.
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

    .status {
        font-size: 0.8rem;
        font-weight: 500;

        &.ok {
            color: $green;
        }

        &.error {
            color: $red;
        }

        &.muted {
            opacity: 0.5;
        }
    }

    .actions {
        display: flex;
        gap: $small;

        .disconnect {
            background-color: transparent;
            border: solid 1px $gray4;
        }
    }
}
</style>