<?php
/**
 * WordPress proxy example for access code validation.
 *
 * Add this as a small plugin, mu-plugin, or theme include.
 * It keeps the Apps Script secret on the server while exposing
 * a safe GET endpoint for front-end pre-validation.
 */

add_action('rest_api_init', function () {
    register_rest_route('access-code/v1', '/validate', array(
        'methods' => 'GET',
        'callback' => 'access_code_validate_proxy_handler',
        'permission_callback' => '__return_true',
    ));
});

function access_code_validate_proxy_handler(WP_REST_Request $request)
{
    $access_code = sanitize_text_field((string) $request->get_param('accessCode'));

    if ($access_code === '') {
        return new WP_REST_Response(array(
            'ok' => false,
            'status' => 'error',
            'message' => 'Missing accessCode.',
        ), 400);
    }

    $apps_script_url = 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec';
    $shared_secret = getenv('ACCESS_CODE_SECRET');

    if (!$shared_secret) {
        return new WP_REST_Response(array(
            'ok' => false,
            'status' => 'error',
            'message' => 'Server secret is not configured.',
        ), 500);
    }

    $url = add_query_arg(array(
        'accessCode' => $access_code,
        'secret' => $shared_secret,
    ), $apps_script_url);

    $response = wp_remote_get($url, array(
        'timeout' => 10,
    ));

    if (is_wp_error($response)) {
        return new WP_REST_Response(array(
            'ok' => false,
            'status' => 'error',
            'message' => 'Unable to reach Apps Script.',
        ), 502);
    }

    $body = wp_remote_retrieve_body($response);
    $data = json_decode($body, true);

    if (!is_array($data)) {
        return new WP_REST_Response(array(
            'ok' => false,
            'status' => 'error',
            'message' => 'Invalid Apps Script response.',
        ), 502);
    }

    return new WP_REST_Response($data, 200);
}
