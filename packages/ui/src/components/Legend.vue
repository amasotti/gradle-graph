<script setup lang="ts"></script>

<template>
  <footer
    class="flex items-center gap-4 border-t border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 shrink-0"
  >
    <span class="flex items-center gap-1">
      <span class="inline-block w-3 h-3 rounded-sm bg-teal-500"></span> module
    </span>
    <span class="flex items-center gap-1">
      <span class="inline-block w-3 h-3 rounded-full bg-blue-500"></span> direct dep
    </span>
    <span class="flex items-center gap-1">
      <span class="inline-block w-3 h-3 rounded-full bg-slate-400"></span> transitive
    </span>
    <span class="flex items-center gap-1">
      <span class="inline-block w-3 h-3 rounded-full bg-slate-400 ring-2 ring-orange-500"></span>
      version conflict
    </span>
    <span class="ml-auto">size = in-degree</span>
  </footer>
</template>
