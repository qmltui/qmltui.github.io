# The live QML editor's runtime linking only QmlTui::Core and QmlTui::Controls
# (zero QtGui / image decoder bloat in the browser bundle).
set(playground_imports "import QtQml\nimport QtQml.Models\nimport QmlTui\nimport QmlTui.Controls\n")
set(playground_modules QmlTui::Core QmlTui::Controls)
set(playground_dependencies TARGET QmlTui::Core TARGET QmlTui::Controls)

# Never instantiated: its imports make qmlimportscanner link every QML plugin
# the playground offers into the static binary.
file(WRITE "${CMAKE_CURRENT_BINARY_DIR}/Imports.qml"
    "// Generated; see CMakeLists.txt.\n${playground_imports}\nQtObject {}\n")

set_source_files_properties("${CMAKE_CURRENT_BINARY_DIR}/Imports.qml"
    PROPERTIES QT_RESOURCE_ALIAS Imports.qml)

qt_add_executable(qmltui_playground main.cpp)

qt_add_qml_module(qmltui_playground
    URI QmlTuiPlayground
    QML_FILES "${CMAKE_CURRENT_BINARY_DIR}/Imports.qml"
    DEPENDENCIES ${playground_dependencies}
)

target_link_libraries(qmltui_playground PRIVATE Qt6::Core Qt6::Qml ${playground_modules})

foreach(plugin_target IN ITEMS
        QmlTuiCoreplugin QmlTuiControlsplugin
        QmlTui::CorePlugin QmlTui::ControlsPlugin)
    if(TARGET ${plugin_target})
        add_dependencies(qmltui_playground ${plugin_target})
    endif()
endforeach()

if(COMMAND qmltui_wasm_app)
    qmltui_wasm_app(qmltui_playground)
endif()
