<?php

if (!function_exists('esc_attr')) {
    function esc_attr($value): string { return htmlspecialchars((string) $value, ENT_QUOTES); }
}
if (!function_exists('esc_html')) {
    function esc_html($value): string { return htmlspecialchars((string) $value, ENT_QUOTES); }
}
if (!function_exists('esc_html__')) {
    function esc_html__($value, $domain = ''): string { return esc_html($value); }
}
if (!function_exists('esc_attr__')) {
    function esc_attr__($value, $domain = ''): string { return esc_attr($value); }
}
if (!function_exists('checked')) {
    function checked($value, $expected, $echo = false): string { return $value === $expected ? ' checked' : ''; }
}
if (!function_exists('current_user_can')) {
    function current_user_can($capability): bool { return false; }
}
if (!function_exists('selected')) {
    function selected($value, $expected, $echo = false): string { return (string) $value === (string) $expected ? ' selected' : ''; }
}
