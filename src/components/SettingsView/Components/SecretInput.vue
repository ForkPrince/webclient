<template>
    <form class="secretinput" @submit.prevent="$emit('submit', input)">
        <div class="left rounded-sm no-scroll">
            <input
                v-model="input"
                :type="showText ? 'text' : 'password'"
                :placeholder="placeholder"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
            />
            <button v-if="showHideButton" type="button" @click="showText = !showText">
                <EyeSvg v-if="showText" />
                <EyeSlashSvg v-else />
            </button>
        </div>
        <div class="right">
            <button type="submit">{{ buttonText ?? $t('Settings.Save') }}</button>
        </div>
    </form>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import EyeSvg from '@/assets/icons/eye.svg'
import EyeSlashSvg from '@/assets/icons/eye.slash.svg'

const props = defineProps<{
    text?: string
    placeholder?: string
    buttonText?: string
    showHideButton?: boolean
}>()

const input = ref('')
// Masked by default. The old version flipped to plain text on the first
// keystroke (showText became true on @input) and only showed the value
// from onMounted — so a value that arrived after mount (settings load
// async) never appeared, and a saved secret was shown in the clear as
// soon as the user typed in it.
const showText = ref(false)

const showHideButton = ref(props.showHideButton === undefined ? true : props.showHideButton)

// Sync the field whenever the saved value arrives or changes, not just
// on mount: the settings store is populated async after this mounts.
watch(
    () => props.text,
    value => {
        input.value = value || ''
    },
    { immediate: true }
)

defineEmits<{
    (e: 'submit', value: string): void
}>()
</script>

<style lang="scss" scoped>
.secretinput {
    display: grid;
    grid-template-columns: 1fr max-content;
    gap: 1rem;
    width: 100%;

    .left {
        display: flex;
        align-items: center;
        gap: 1rem;
        position: relative;
        background-color: $gray5;

        input {
            height: 100%;
            width: 100%;
            border: none;
            outline: none;
            background: none;
            padding: $small;
            font-size: 12px;
            font-family: 'SF Mono', monospace;
            // Only `color` was set here. Browsers render password and
            // autofilled text through -webkit-text-fill-color, which can
            // fall back to transparent and leave typed text invisible on
            // the dark field — the reported bug. Set both, plus the caret.
            color: $white;
            -webkit-text-fill-color: $white;
            caret-color: $white;

            &::placeholder {
                -webkit-text-fill-color: #d1d1d1;
            }
        }

        svg {
            height: 1rem;
        }

        button {
            background: none;
        }
    }

    .right {
        button {
            height: 100% !important;
        }
    }
}
</style>
