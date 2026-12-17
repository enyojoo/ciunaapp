import { Stack } from "expo-router"
import { stackMotion } from "@/lib/stack-motion"
import { colors } from "@/lib/theme"

export default function ExpertsLayout() {
  return (
    <Stack
      screenOptions={{
        ...stackMotion,
        headerStyle: { backgroundColor: colors.paper },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="browse" />
      <Stack.Screen name="services" />
      <Stack.Screen name="c/[category]" />
      {/* These screens draw the shared hub top bar themselves, so the native header stays off. */}
      <Stack.Screen name="[slug]" />
      <Stack.Screen name="s/[serviceId]" />
      <Stack.Screen name="book/[serviceId]" />
    </Stack>
  )
}
